import { Router } from "express";
import { env } from "../config/env";
import { openApiDocument } from "../config/openapi";

export const docsRoutes = Router();

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

docsRoutes.get(env.openApiJsonPath, (_req, res) => {
  res.json(openApiDocument);
});

docsRoutes.get(env.apiDocsPath, (_req, res) => {
  res.type("html").send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(env.apiDocsTitle)}</title>
    <link rel="stylesheet" href="${escapeHtml(env.swaggerUiCssUrl)}" />
    <style>
      body { margin: 0; background: #f7f7f7; }
      .swagger-ui .topbar { display: none; }
    </style>
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="${escapeHtml(env.swaggerUiBundleUrl)}"></script>
    <script>
      window.ui = SwaggerUIBundle({
        url: ${JSON.stringify(env.openApiJsonPath)},
        dom_id: "#swagger-ui",
        deepLinking: true,
        presets: [SwaggerUIBundle.presets.apis],
        layout: "BaseLayout"
      });
    </script>
  </body>
</html>`);
});
