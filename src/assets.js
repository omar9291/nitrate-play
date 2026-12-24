// Every asset goes through asset(), so the packer can replace files with embedded data.
const packed = globalThis.__PACKED || null
export const asset = name => packed ? packed[name] : new URL('../assets/' + name, import.meta.url).href
