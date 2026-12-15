export function fruitClasses() {
  return Object.freeze({
    Logia: 'infrastructure & data',
    Zoan: 'models & animals',
    Paramecia: 'tools',
  } as const)
}
export type FruitClass = keyof ReturnType<typeof fruitClasses>
export const FRUIT_CLASSES = fruitClasses()

export interface DevilFruitEntry {
  readonly key: string
  readonly name: string
  readonly plainTech: string
  readonly note?: string
}

function entry(key: string, name: string, plainTech: string, note?: string): DevilFruitEntry {
  return Object.freeze(note === undefined ? { key, name, plainTech } : { key, name, plainTech, note })
}

/** Sixteen-row glossary. Class stays off each row until a card opts in. */
export function devilFruitGlossary(): readonly DevilFruitEntry[] {
  return Object.freeze([
    entry('python', 'Hebi Hebi no Mi, Model: Python', 'Python', 'hebi = snake; Model: Python avoids bare canon Hebi Hebi'),
    entry('typescript', 'Taipu Taipu no Mi', 'TypeScript'),
    entry('react', 'Reakuto Reakuto no Mi', 'React'),
    entry('nextjs', 'Nekusuto Nekusuto no Mi', 'Next.js', 'Used on Rotation'),
    entry('fastapi', 'Haya Haya no Mi', 'FastAPI', 'haya = fast'),
    entry('tailwind', 'Oikaze Oikaze no Mi', 'Tailwind CSS', 'oikaze = tailwind'),
    entry('pytorch', 'Taimatsu Taimatsu no Mi', 'PyTorch', 'taimatsu = torch'),
    entry('pinecone', 'Matsu Matsu no Mi', 'Pinecone', 'matsu = pine'),
    entry('gemini', 'Futago Futago no Mi', 'Gemini', 'futago = twins'),
    entry('embeddings', 'Bekutoru Bekutoru no Mi', 'Embeddings / vectors', 'Used on TheOneRec'),
    entry('pyspark', 'Hibana Hibana no Mi', 'PySpark', 'hibana = spark'),
    entry('databricks', 'Renga Renga no Mi', 'Databricks', 'renga = brick'),
    entry('docker', 'Kontena Kontena no Mi', 'Docker', 'kontena = container'),
    entry('cloud', 'Kuraudo Kuraudo no Mi', 'Cloud (AWS, Cloudflare)', 'Avoids canon Kumo Kumo'),
    entry('transformers', 'Henshin Henshin no Mi', 'Transformers', 'henshin = transform'),
    entry('browser-extension', 'Kakuchō Kakuchō no Mi', 'Browser extension', 'kakuchō = extension; used on JohnnyCheck'),
  ])
}
export const DEVIL_FRUIT_GLOSSARY: readonly DevilFruitEntry[] = devilFruitGlossary()
