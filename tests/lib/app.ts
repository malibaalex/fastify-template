import App from "@/app/app.js";
import routes from "@/app/routes/index.js";

const appWrapper = new App(routes);

export const app = await appWrapper.ready();
export const server = app.server;
export const closeApp = () => appWrapper.close();