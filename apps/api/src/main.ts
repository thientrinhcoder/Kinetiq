import "reflect-metadata";
import { readPort } from "./config.js";
import { createApiApp } from "./create-app.js";

const port = readPort();
const app = await createApiApp();
await app.listen(port);
