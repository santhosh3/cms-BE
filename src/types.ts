import { Knex } from 'knex';

export type ColumnType = 'string' | 'text' | 'integer' | 'boolean';

export interface ForeignKeyDefinition {
  referencesTable: string;
  referencesColumn: string;
  onDelete?: 'CASCADE' | 'SET NULL' | 'RESTRICT' | 'NO_ACTION';
}

export interface FieldDefinition {
  name: string;
  type: ColumnType;
  required: boolean;
  primaryKey?: boolean;
  autoIncrement?: boolean;
  unique?: boolean;
  length?: number;
  min?: number;
  max?: number;
  defaultValue?: string;
  foreignKey?: ForeignKeyDefinition;
}

export interface CreateTableRequest {
  tableName: string;
  fields: FieldDefinition[];
}

export interface GraphQLContext {
  db: Knex;
}

export interface SQLiteMasterRow {
  name: string;
}

export interface SQLiteForeignKeyRow {
  id: number;
  seq: number;
  table: string;
  from: string;
  to: string;
  on_update: string;
  on_delete: string;
}
 
export interface SQLiteTableInfoRow {
  cid: number;
  name: string;
  type: string;
  notnull: number; // 1 = NOT NULL, 0 = NULLABLE
  dflt_value: string | null;
  pk: number; // > 0 if it is part of primary key
}