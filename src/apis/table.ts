import { Knex } from 'knex';
import {
    CreateTableRequest,
    FieldDefinition,
    GraphQLContext,
    SQLiteMasterRow,
    SQLiteForeignKeyRow,
    SQLiteTableInfoRow
} from '../types.js';

const IDENTIFIER_REGEX = /^[a-zA-Z0-9_]+$/;

export const createTableResolver = {
    Query: {
        healthCheck: () => 'Server up and running!',
        getDatabaseSchema: async (_: any, __: any, { db }: GraphQLContext) => {
            try {
                const tables = await db<SQLiteMasterRow>('sqlite_master')
                    .select('name')
                    .where('type', 'table')
                    .andWhere('name', 'not like', 'sqlite_%')
                    .andWhere('name', 'not like', 'knex_%');

                const schemaInfo = await Promise.all(
                    tables.map(async (t) => {
                        const rawFields = await db.raw<SQLiteTableInfoRow[]>(
                            `PRAGMA table_info(??)`,
                            [t.name]
                        );
                        const rawRelations = await db.raw<SQLiteForeignKeyRow[]>(
                            `PRAGMA foreign_key_list(??)`,
                            [t.name]
                        );
                        const fields = rawFields.map((field) => ({
                            name: field.name,
                            type: field.type.toLowerCase(),
                            required: field.notnull === 1,
                            primaryKey: field.pk > 0,
                            defaultValue: field.dflt_value !== null ? String(field.dflt_value) : null
                        }));
                        const relations = rawRelations.map((rel) => ({
                            fromColumn: rel.from,
                            toTable: rel.table,
                            toColumn: rel.to,
                            onDelete: rel.on_delete
                        }));

                        return {
                            tableName: t.name,
                            fields,
                            relations
                        };
                    })
                );

                return schemaInfo;
            } catch (error: any) {
                throw new Error(`Failed to discover schema maps: ${error.message}`);
            }
        },
        getUiFormSchema: () => {
            return {
                tableFormFields: [
                    {
                        key: "tableName",
                        label: "Table Name",
                        component: "text",
                        defaultValue: "",
                        placeholder: "e.g., construction_logs",
                        options: null,
                        validation: { required: true, min: 3, max: 50, pattern: "^[a-zA-Z_][a-zA-Z0-9_]*$" },
                        dependsOn: null
                    }
                ],
                columnFormFields: {
                    Text: [
                        {
                            key: "length",
                            label: "Maximum Character Length",
                            component: "number",
                            defaultValue: "255",
                            placeholder: "e.g., 255",
                            options: null,
                            validation: { required: false, min: 1 }
                        },
                        {
                            key: "regexPattern",
                            label: "Custom Validation Regex",
                            component: "text",
                            defaultValue: "",
                            placeholder: "e.g., ^[A-Z]{3}$",
                            options: null,
                            validation: { required: false }
                        }
                    ],
                    Bool: [
                        {
                            key: "initialState",
                            label: "Default Checked State",
                            component: "checkbox",
                            defaultValue: "false",
                            placeholder: null,
                            options: null,
                            validation: { required: false }
                        }
                    ],
                    Number: [
                        {
                            key: "minValue",
                            label: "Minimum allowed value",
                            component: "number",
                            defaultValue: "",
                            placeholder: "0",
                            options: null,
                            validation: { required: false }
                        },
                        {
                            key: "maxValue",
                            label: "Maximum allowed value",
                            component: "number",
                            defaultValue: "",
                            placeholder: "1000",
                            options: null,
                            validation: { required: false }
                        }
                    ],
                    Enumuration: [
                        {
                            key: "choices",
                            label: "Allowed Options (Comma Separated)",
                            component: "text",
                            defaultValue: "",
                            placeholder: "e.g., small, medium, large",
                            options: null,
                            validation: { required: true }
                        }
                    ],
                    Relation: [
                        {
                            key: "targetCollection",
                            label: "Link to Table",
                            component: "singleSelect",
                            defaultValue: "",
                            placeholder: "Select table alignment",
                            options: [
                                { label: "users", value: "users" },
                                { label: "projects", value: "projects" }
                            ],
                            validation: { required: true }
                        },
                        {
                            key: "onDeleteBehavior",
                            label: "On Delete Action",
                            component: "singleSelect",
                            defaultValue: "CASCADE",
                            placeholder: null,
                            options: [
                                { label: "Cascade Delete", value: "CASCADE" },
                                { label: "Restrict", value: "RESTRICT" },
                                { label: "Do Nothing", value: "NO_ACTION" }
                            ],
                            validation: { required: true }
                        }
                    ]
                }
            }
        }
    },
    Mutation: {
        createDynamicTable: async (
            _: any,
            { input }: { input: CreateTableRequest },
            { db }: GraphQLContext
        ) => {
            const { tableName, fields } = input;

            if (!tableName || !IDENTIFIER_REGEX.test(tableName)) {
                return {
                    success: false,
                    message: 'Invalid table name format. Use only alphanumeric characters and underscores.'
                };
            }

            if (tableName.toLowerCase().startsWith('sqlite_')) {
                return {
                    success: false,
                    message: 'Table name cannot use reserved "sqlite_" system prefix.'
                };
            }

            try {
                const exists = await db.schema.hasTable(tableName);
                if (exists) {
                    return {
                        success: false,
                        message: `Table "${tableName}" already exists.`
                    };
                }

                await db.schema.createTable(tableName, (table: Knex.CreateTableBuilder) => {
                    fields.forEach((field: FieldDefinition) => {
                        if (!IDENTIFIER_REGEX.test(field.name)) {
                            throw new Error(`Invalid column name structure detected: "${field.name}"`);
                        }

                        let column: Knex.ColumnBuilder;

                        if (field.autoIncrement && field.type === 'integer') {
                            column = table.increments(field.name);
                        } else {
                            switch (field.type) {
                                case 'string':
                                    column = table.string(field.name, field.length ?? 255);
                                    break;
                                case 'text':
                                    column = table.text(field.name);
                                    break;
                                case 'integer':
                                    column = table.integer(field.name);
                                    break;
                                case 'boolean':
                                    column = table.boolean(field.name);
                                    break;
                                default:
                                    column = table.string(field.name);
                            }

                            if (field.primaryKey) {
                                column.primary();
                            }
                        }

                        if (field.required) {
                            column.notNullable();
                        } else {
                            column.nullable();
                        }

                        if (field.unique) {
                            column.unique();
                        }

                        if (field.defaultValue !== undefined) {
                            let parsedDefault: any = field.defaultValue;
                            if (field.type === 'boolean') {
                                parsedDefault = field.defaultValue === 'true' || field.defaultValue === '1';
                            } else if (field.type === 'integer') {
                                parsedDefault = parseInt(field.defaultValue, 10);
                            }
                            column.defaultTo(parsedDefault);
                        }

                        if (field.type === 'integer') {
                            if (field.min !== undefined && field.max !== undefined) {
                                table.check(`?? BETWEEN ? AND ?`, [field.name, field.min, field.max]);
                            } else if (field.min !== undefined) {
                                table.check(`?? >= ?`, [field.name, field.min]);
                            } else if (field.max !== undefined) {
                                table.check(`?? <= ?`, [field.name, field.max]);
                            }
                        }

                        if (field.foreignKey) {
                            const fk = field.foreignKey;
                            if (!IDENTIFIER_REGEX.test(fk.referencesTable) || !IDENTIFIER_REGEX.test(fk.referencesColumn)) {
                                throw new Error(`Invalid foreign key layout pointing onto field: "${field.name}"`);
                            }

                            column.references(fk.referencesColumn)
                                .inTable(fk.referencesTable)
                                .onDelete(fk.onDelete ?? 'NO ACTION');
                        }
                    });

                    table.timestamps(true, true);
                });

                return {
                    success: true,
                    message: `Table "${tableName}" has been successfully built dynamically.`,
                    tableName
                };

            } catch (error: any) {
                return {
                    success: false,
                    message: `Dynamic setup error occurred: ${error.message}`
                };
            }
        }
    }
};