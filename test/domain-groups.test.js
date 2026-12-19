const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const {
    createRegistrableDomainResolver,
    groupTabsByRegistrableDomain
} = require("../registrable-domain.js");

const publicSuffixList = fs.readFileSync(
    path.join(__dirname, "..", "public_suffix_list.dat"),
    "utf8"
);
const resolveDomain = createRegistrableDomainResolver(publicSuffixList);

test("groups subdomains by registrable domain, including multi-label suffixes", () => {
    assert.equal(resolveDomain("mail.example.co.uk"), "example.co.uk");
    assert.equal(resolveDomain("www.example.co.uk"), "example.co.uk");
    assert.equal(resolveDomain("example.com.au"), "example.com.au");
});

test("honors private, wildcard, and exception suffix rules", () => {
    assert.equal(resolveDomain("alice.github.io"), "alice.github.io");
    assert.equal(resolveDomain("www.ck"), "www.ck");
    assert.equal(resolveDomain("shop.city.kawasaki.jp"), "city.kawasaki.jp");
});

test("keeps IP addresses and single-label hosts intact", () => {
    assert.equal(resolveDomain("127.0.0.1"), "127.0.0.1");
    assert.equal(resolveDomain("[::1]"), "[::1]");
    assert.equal(resolveDomain("localhost"), "localhost");
});

test("groups only valid web tabs and ignores tabs without a usable id", () => {
    const tabs = [
        { id: 1, url: "https://mail.example.co.uk/inbox" },
        { id: 2, url: "http://www.example.co.uk/" },
        { id: 3, url: "https://other.example.com/" },
        { id: 4, url: "edge://settings/" },
        { id: 5, url: "not a url" },
        { url: "https://example.co.uk/" }
    ];

    const groups = groupTabsByRegistrableDomain(tabs, resolveDomain);

    assert.deepEqual([...groups.keys()], ["example.co.uk", "example.com"]);
    assert.deepEqual(groups.get("example.co.uk").map((tab) => tab.id), [1, 2]);
    assert.deepEqual(groups.get("example.com").map((tab) => tab.id), [3]);
});

test("applies PSL wildcard and exception rules", () => {
    const resolveFixtureDomain = createRegistrableDomainResolver([
        "com",
        "*.ck",
        "!www.ck"
    ].join("\n"));

    assert.equal(resolveFixtureDomain("a.b.ck"), "a.b.ck");
    assert.equal(resolveFixtureDomain("www.ck"), "www.ck");
    assert.equal(resolveFixtureDomain("shop.www.ck"), "www.ck");
});

test("creates one window and one named tab group per registrable domain", async () => {
    const tabs = [
        { id: 1, url: "https://mail.example.co.uk/" },
        { id: 2, url: "https://www.example.co.uk/" },
        { id: 3, url: "https://example.com/" }
    ];
    const windows = [];
    const groups = [];
    const groupTitles = [];
    let onClicked;
    let nextWindowId = 10;
    let nextGroupId = 20;
    const chrome = {
        action: {
            onClicked: { addListener: (listener) => { onClicked = listener; } },
            setBadgeText() {},
            setTitle() {}
        },
        runtime: {
            lastError: null,
            getURL: (file) => file
        },
        tabs: {
            query: (query, callback) => callback(tabs),
            move: (tabIds, options, callback) => callback(tabIds),
            group: (options, callback) => {
                groups.push({ ...options, id: nextGroupId });
                callback(nextGroupId++);
            }
        },
        tabGroups: {
            update: (groupId, options, callback) => {
                groupTitles.push(options.title);
                callback({ groupId, ...options });
            }
        },
        windows: {
            create: (options, callback) => {
                windows.push(options);
                callback({ id: nextWindowId++ });
            }
        }
    };
    const context = {
        chrome,
        console,
        fetch: async () => ({
            ok: true,
            text: async () => publicSuffixList
        }),
        importScripts: () => { context.DomainGroups = require("../registrable-domain.js"); }
    };

    vm.runInNewContext(
        fs.readFileSync(path.join(__dirname, "..", "background.js"), "utf8"),
        context
    );
    await onClicked();

    assert.equal(windows.length, 2);
    assert.deepEqual(windows.map((window) => window.tabId), [1, 3]);
    assert.deepEqual(groups.map((group) => group.tabIds), [[1, 2], [3]]);
    assert.deepEqual(groups.map((group) => group.createProperties.windowId), [10, 11]);
    assert.deepEqual(groupTitles, ["example.co.uk", "example.com"]);
});
