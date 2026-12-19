(function (root) {
    function toAsciiRule(rule) {
        return new URL(`http://${rule}`).hostname.toLowerCase();
    }

    function createRegistrableDomainResolver(publicSuffixList) {
        const exactRules = new Set();
        const wildcardRules = new Set();
        const exceptionRules = new Set();

        publicSuffixList.split(/\r?\n/).forEach((line) => {
            const rule = line.trim();
            if (!rule || rule.startsWith("//")) {
                return;
            }

            if (rule.startsWith("!")) {
                exceptionRules.add(toAsciiRule(rule.slice(1)));
            } else if (rule.startsWith("*.")) {
                wildcardRules.add(toAsciiRule(rule.slice(2)));
            } else {
                exactRules.add(toAsciiRule(rule));
            }
        });

        return function getRegistrableDomain(hostname) {
            const host = hostname.toLowerCase().replace(/\.$/, "");
            if (!host || host.includes(":") || isIpv4Address(host)) {
                return host;
            }

            const labels = host.split(".");
            if (labels.some((label) => !label)) {
                return host;
            }

            let publicSuffixLength = 1;
            let exceptionLength = 0;

            for (let index = 0; index < labels.length; index += 1) {
                const candidate = labels.slice(index).join(".");
                const candidateLength = labels.length - index;

                if (exceptionRules.has(candidate)) {
                    exceptionLength = Math.max(exceptionLength, candidateLength);
                }
                if (exactRules.has(candidate)) {
                    publicSuffixLength = Math.max(publicSuffixLength, candidateLength);
                }
                if (index > 0 && wildcardRules.has(candidate)) {
                    publicSuffixLength = Math.max(publicSuffixLength, candidateLength + 1);
                }
            }

            if (exceptionLength) {
                publicSuffixLength = exceptionLength - 1;
            }

            if (labels.length <= publicSuffixLength) {
                return host;
            }
            return labels.slice(-(publicSuffixLength + 1)).join(".");
        };
    }

    function isIpv4Address(host) {
        const parts = host.split(".");
        return parts.length === 4 && parts.every((part) => {
            if (!/^\d{1,3}$/.test(part)) {
                return false;
            }
            const value = Number(part);
            return value >= 0 && value <= 255;
        });
    }

    function groupTabsByRegistrableDomain(tabs, resolveDomain) {
        const groups = new Map();

        tabs.forEach((tab) => {
            if (!Number.isInteger(tab.id) || !tab.url) {
                return;
            }

            let url;
            try {
                url = new URL(tab.url);
            } catch {
                return;
            }
            if (url.protocol !== "http:" && url.protocol !== "https:") {
                return;
            }

            const domain = resolveDomain(url.hostname);
            if (!groups.has(domain)) {
                groups.set(domain, []);
            }
            groups.get(domain).push(tab);
        });

        return groups;
    }

    const api = {
        createRegistrableDomainResolver,
        groupTabsByRegistrableDomain
    };
    root.DomainGroups = api;
    if (typeof module !== "undefined" && module.exports) {
        module.exports = api;
    }
})(globalThis);
