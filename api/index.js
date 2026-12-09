import { createApp } from "../server/index.js";

const isVercel = Boolean(process.env.VERCEL);

const app = createApp(
  isVercel
    ? {
        dataFile: "/tmp/campustrace-data.json",
        uploadsDir: "/tmp/campustrace-uploads",
        clientDistDir: null,
      }
    : {}
);

export default app;
