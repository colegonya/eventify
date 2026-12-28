// Pages the tabs have asked for ahead of time (see NavTabs), by address. A page
// that opens from here can be old, and FreshOnArrival uses this to tell.
const asked = new Set();

const address = (href) => {
  const [path, query = ""] = href.split("?");
  return `${path}?${new URLSearchParams(query)}`;
};

export function markLoadedAhead(href) {
  asked.add(address(href));
}

export function wasLoadedAhead(pathname, query) {
  return asked.has(address(`${pathname}?${query}`));
}
