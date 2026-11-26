import dotenv from "dotenv";

dotenv.config();

async function start() {
  const { default: app } = await import("./app");
  const { seedIfEmpty } = await import("./utils/seed");

  const port = Number(process.env.PORT ?? 5000);

  await seedIfEmpty();

  app.listen(port, () => {
    console.log(`API running on http://localhost:${port}`);
  });
}

start();