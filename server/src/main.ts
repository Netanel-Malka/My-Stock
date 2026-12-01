import "dotenv/config";
import { app } from "./presentation/app.js";
import { prisma } from "./infrastructure/database/prisma.js";

const port = Number(process.env.PORT ?? 4000);
const server = app.listen(port, () => {
  console.info(`My Stock API listening on http://localhost:${port}/api/v1`);
});

function shutdown() {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
