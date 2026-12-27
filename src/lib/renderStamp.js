/** Different on every server render, so the browser can tell a new copy of a page from an old one. */
export const renderStamp = () => crypto.randomUUID();
