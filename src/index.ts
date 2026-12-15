import type { CollectionSlug, Config } from 'payload'

import { visualEditorMutationHandler } from './endpoints/visualEditorMutationHandler.js'
import { previewDocument, stripEditingMetadata } from './utils/source-map.js'

export type PayloadVisualEditorConfig = {
  /**
   * List of collections to add a custom field
   */
  collections?: Partial<Record<CollectionSlug, true>>
  disabled?: boolean
}

const payloadVisualEditor =
  (pluginOptions: PayloadVisualEditorConfig) =>
  (config: Config): Config => {
    if (!config.collections) {
      config.collections = []
    }

    if (pluginOptions.collections) {
      for (const collectionSlug in pluginOptions.collections) {
        const collection = config.collections.find(
          (collection) => collection.slug === collectionSlug,
        )

        if (collection) {
          const sourceMapFields = [...collection.fields]

          collection.fields.push({
            name: '_sourceMap',
            type: 'json',
            admin: {
              disabled: true,
              hidden: true,
              position: 'sidebar',
            },
            virtual: true,
          })

          collection.hooks ??= {}
          collection.hooks.afterRead ??= []
          // `locale: 'all'` returns locale maps, not an editable preview.
          collection.hooks.afterRead.push(({ context, doc, req }) =>
            context.contentSourceMap === true && !pluginOptions.disabled && req.locale !== 'all'
              ? previewDocument(sourceMapFields, doc)
              : { ...doc, _sourceMap: undefined },
          )
          collection.hooks.beforeValidate ??= []
          collection.hooks.beforeValidate.unshift(
            ({ data }) => data && stripEditingMetadata(sourceMapFields, data),
          )
        }
      }
    }

    /**
     * If the plugin is disabled, we still want to keep added collections/fields so the database schema is consistent which is important for migrations.
     * If your plugin heavily modifies the database schema, you may want to remove this property.
     */
    if (pluginOptions.disabled) {
      return config
    }

    if (!config.endpoints) {
      config.endpoints = []
    }

    if (!config.admin) {
      config.admin = {}
    }

    if (!config.admin.components) {
      config.admin.components = {}
    }

    if (!config.admin.components.beforeDashboard) {
      config.admin.components.beforeDashboard = []
    }

    config.endpoints.push({
      handler: visualEditorMutationHandler,
      method: 'post',
      path: '/payloadcms-visual-editor',
    })

    return config
  }

export { payloadVisualEditor }
export { RichText, type RichTextProps } from './exports/rich-text.js'
export type { EditableValue } from './types.js'
export { createEditableAttrs, editable, type EditableAttrs } from './utilities.js'
export type { RichTextValue } from './utils/rich-text.js'
export { buildSourceMap, type ContentSourceMap } from './utils/source-map.js'
