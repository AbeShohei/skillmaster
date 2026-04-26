export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { bootIndexer } = await import("./lib/indexer");
    void bootIndexer();
  }
}
