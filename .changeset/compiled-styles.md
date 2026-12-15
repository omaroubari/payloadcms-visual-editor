---
"payloadcms-visual-editor": patch
---

Ship compiled CSS modules instead of Sass sources, so sites no longer need `sass` installed to build with the plugin. Remove the `engines.node` constraint that caused install warnings on Node versions older than 24.17.
