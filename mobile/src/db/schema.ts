/**
 * Tabelas locais (SQLite), espelho das tabelas sincronizáveis do serviço finance.
 * Os nomes de tabela e coluna são os mesmos do JSON da API, para a sincronização
 * não precisar de mapeamento.
 *
 * Colunas comuns a todas: id, createdAt, updatedAt, deletedAt (exclusão lógica),
 * serverVersion (última versão vinda do servidor) e dirty (0 = sincronizado,
 * 1 = alteração local pendente, 2 = rejeitado pelo servidor).
 */
export type ColumnType = 'text' | 'int' | 'bool';

export interface Column {
  name: string;
  type: ColumnType;
  nullable?: boolean;
}

export interface TableDef {
  name: TableName;
  columns: Column[];
}

export type TableName = 'categories' | 'recurringRules' | 'transactions' | 'budgets' | 'goals' | 'goalContributions';

const c = (name: string, type: ColumnType, nullable = false): Column => ({ name, type, nullable });

export const TABLES: TableDef[] = [
  {
    name: 'categories',
    columns: [c('name', 'text'), c('type', 'text'), c('color', 'text'), c('icon', 'text'), c('archived', 'bool')],
  },
  {
    name: 'recurringRules',
    columns: [
      c('type', 'text'),
      c('description', 'text'),
      c('amountCents', 'int'),
      c('categoryId', 'text', true),
      c('dayOfMonth', 'int'),
      c('startMonth', 'text'),
      c('endMonth', 'text', true),
      c('active', 'bool'),
    ],
  },
  {
    name: 'transactions',
    columns: [
      c('type', 'text'),
      c('kind', 'text'),
      c('description', 'text'),
      c('amountCents', 'int'),
      c('categoryId', 'text', true),
      c('date', 'text'),
      c('competenceMonth', 'text'),
      c('paid', 'bool'),
      c('notes', 'text', true),
      c('recurringId', 'text', true),
      c('installmentGroupId', 'text', true),
      c('installmentNumber', 'int', true),
      c('installmentTotal', 'int', true),
    ],
  },
  {
    name: 'budgets',
    columns: [c('categoryId', 'text'), c('amountCents', 'int'), c('month', 'text', true)],
  },
  {
    name: 'goals',
    columns: [c('name', 'text'), c('targetCents', 'int'), c('deadline', 'text', true), c('color', 'text')],
  },
  {
    name: 'goalContributions',
    columns: [c('goalId', 'text'), c('amountCents', 'int'), c('date', 'text'), c('note', 'text', true)],
  },
];

export const TABLE_BY_NAME = Object.fromEntries(TABLES.map((t) => [t.name, t])) as Record<TableName, TableDef>;

/** Colunas enviadas/recebidas na sincronização (sem `dirty`). */
export const COMMON_COLUMNS = ['id', 'createdAt', 'updatedAt', 'deletedAt'] as const;

export function allColumns(t: TableDef): string[] {
  return [...COMMON_COLUMNS, ...t.columns.map((col) => col.name), 'serverVersion', 'dirty'];
}

function createTableSql(t: TableDef): string {
  const sqlType = (col: Column) => (col.type === 'text' ? 'TEXT' : 'INTEGER');
  const cols = [
    'id TEXT PRIMARY KEY NOT NULL',
    'createdAt TEXT NOT NULL',
    'updatedAt TEXT NOT NULL',
    'deletedAt TEXT',
    ...t.columns.map((col) => `${col.name} ${sqlType(col)}${col.nullable ? '' : ' NOT NULL'}`),
    'serverVersion INTEGER',
    'dirty INTEGER NOT NULL DEFAULT 0',
  ];
  return `CREATE TABLE IF NOT EXISTS ${t.name} (\n  ${cols.join(',\n  ')}\n);
CREATE INDEX IF NOT EXISTS ${t.name}_dirty ON ${t.name} (dirty) WHERE dirty <> 0;`;
}

/** Migrations do banco local, aplicadas em ordem conforme PRAGMA user_version. */
export const LOCAL_MIGRATIONS: string[] = [
  // v1
  [
    'CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY NOT NULL, value TEXT);',
    ...TABLES.map(createTableSql),
    'CREATE INDEX IF NOT EXISTS transactions_month ON transactions (competenceMonth);',
    'CREATE INDEX IF NOT EXISTS transactions_recurring ON transactions (recurringId, competenceMonth);',
  ].join('\n'),
];
