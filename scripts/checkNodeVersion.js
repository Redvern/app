const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 25 || major === 25 && minor < 5) throw `Your node version (${process.version}) is too old, please update to v25.5 or higher https://nodejs.org/en/download/`;
