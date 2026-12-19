importScripts("registrable-domain.js");

const gridColumns = 3;
const windowWidth = 400;
const windowHeight = 300;
const listPromise = fetch(chrome.runtime.getURL("public_suffix_list.dat")).then(
    (response) => {
        if (!response.ok) {
            throw new Error(`Could not load the Public Suffix List (${response.status})`);
        }
        return response.text();
    }
).then((list) => DomainGroups.createRegistrableDomainResolver(list));

function callChromeApi(invoke) {
    return new Promise((resolve, reject) => {
        invoke((result) => {
            const error = chrome.runtime.lastError;
            if (error) {
                reject(new Error(error.message));
            } else {
                resolve(result);
            }
        });
    });
}

chrome.action.onClicked.addListener(async () => {
    chrome.action.setBadgeText({ text: "" });
    chrome.action.setTitle({ title: "Dividi e raggruppa le schede per dominio" });

    try {
        const [resolveDomain, tabs] = await Promise.all([
            listPromise,
            callChromeApi((callback) => chrome.tabs.query({}, callback))
        ]);
        const domainGroups = DomainGroups.groupTabsByRegistrableDomain(tabs, resolveDomain);
        let index = 0;

        for (const [domain, domainTabs] of domainGroups) {
            const row = Math.floor(index / gridColumns);
            const column = index % gridColumns;
            const tabIds = domainTabs.map((tab) => tab.id);
            const newWindow = await callChromeApi((callback) => chrome.windows.create({
                tabId: tabIds[0],
                width: windowWidth,
                height: windowHeight,
                left: column * windowWidth,
                top: row * windowHeight
            }, callback));

            if (!newWindow || !Number.isInteger(newWindow.id)) {
                throw new Error(`Could not create a window for ${domain}`);
            }

            if (tabIds.length > 1) {
                await callChromeApi((callback) => chrome.tabs.move(
                    tabIds.slice(1),
                    { windowId: newWindow.id, index: -1 },
                    callback
                ));
            }

            const groupId = await callChromeApi((callback) => chrome.tabs.group({
                tabIds,
                createProperties: { windowId: newWindow.id }
            }, callback));
            await callChromeApi((callback) => chrome.tabGroups.update(
                groupId,
                { title: domain },
                callback
            ));

            index += 1;
        }
    } catch (error) {
        console.error("Could not split and group tabs by domain:", error);
        chrome.action.setBadgeText({ text: "!" });
        chrome.action.setTitle({ title: "Unable to split and group tabs. See extension errors." });
    }
});
