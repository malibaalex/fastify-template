import App from "@/app/app.js";
import routes from "@/app/routes/index.js";
import { prisma } from "@/core/database/db.js";
import { logger } from "@/core/utils/index.js";
import closeWithGrace from "close-with-grace";

const app = await new App(routes).init();

// Runs on SIGTERM / SIGINT, and on an uncaught exception or unhandled rejection.
// If it takes longer than 10 seconds, the process exits anyway.
closeWithGrace({ delay: 10_000 }, async ({ err, signal }) => {
  if (err) {
    logger.error({ err }, "closing because of an error");
  } else {
    logger.info({ signal }, "shutting down");
  }

  await app.close(); // stops accepting requests, waits for in-flight ones
  await prisma.$disconnect();
});

app.listen();
