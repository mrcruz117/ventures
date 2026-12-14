export type Expr = string | number | boolean | null | undefined;

export interface Row {
  id: string;
  _e?: string;
  created_at?: string;
  updated_at?: string;
  created_by?: string;
  updated_by?: string;
  [k: string]: unknown;
}

export interface User { id: string; name: string; role: string; subtitle?: string; location?: string; [k: string]: unknown }

export type FieldType = 'text' | 'longtext' | 'number' | 'integer' | 'money' | 'percent' | 'date' | 'time' | 'datetime' | 'bool' | 'enum' | 'ref' | 'email' | 'phone' | 'multi';

export interface Option { id: string; label: string; color?: string; aliases?: string[] }

export interface Field {
  id: string;
  label: string;
  type: FieldType;
  ref?: string;
  options?: Option[];
  formula?: string;
  default?: unknown;
  defaultExpr?: string;
  defaultValue?: unknown;
  required?: boolean | string;
  readonly?: boolean | string;
  unique?: boolean;
  min?: number;
  max?: number;
  hidden_from?: string[];
  visible_to?: string[];
  editable_by?: string[];
  on_delete?: 'cascade' | string;
  touch_parent?: boolean;
  help?: string;
  section?: string;
  multiline?: boolean;
  flag_above?: number;
}

export interface Collection {
  id: string;
  label: string;
  entity: string;
  via?: string;
  where?: string;
  match?: string;
  layout?: string;
  first?: boolean;
  hidden?: boolean;
  columns?: string[];
}

export interface Rule { id: string; on?: string[]; when?: Expr; check: Expr; severity?: 'warning' | 'error'; field?: string; message: string }
export interface Alert { id: string; roles?: string[]; when: Expr; tone?: string; message: string }

export interface Effect {
  set?: Record<string, Expr>;
  create?: { entity: string; values?: Record<string, Expr>; unless_exists?: Expr };
  update_related?: { path: string; set: Record<string, Expr> };
  transition?: string;
  notify?: { to_role?: string; to_user?: Expr; message: string; tone?: string };
}

export interface Automation { id: string; label?: string; on: string | string[]; when?: Expr; once?: boolean; do: Effect[] }

export interface Input { id: string; label: string; field?: string; required?: boolean; type?: FieldType; suggest?: string }
export interface Guard { check: Expr; message: string; unless_role?: string[] }

export interface Transition {
  id: string;
  label: string;
  from?: string[];
  to?: string;
  tone?: string;
  roles?: string[];
  inputs?: Input[];
  guards?: Guard[];
  require?: string[];
  set?: Record<string, Expr>;
  effects?: Effect[];
  hidden_when?: Expr;
  when?: Expr;
}

export interface State { id: string; label: string; short?: string; tone?: string; minor?: boolean; locked?: boolean; editable?: string[]; legacy?: boolean }

export interface Workflow {
  field: string;
  label?: string;
  states: State[];
  initial: string;
  stateMap: Record<string, State>;
  transitions: Transition[];
  transitionMap: Record<string, Transition>;
  hide_unpermitted?: boolean;
}

export type Permission = boolean | string;
export interface AccessObject { read?: Permission; create?: Permission; update?: Permission; delete?: Permission; hide?: string[]; readonly?: string[] }
export type AccessRule = 'all' | 'read' | 'none' | AccessObject;
export interface Access { read: Permission; create: Permission; update: Permission; delete: Permission; hide: string[]; readonly: string[] }

export interface Schedule { date: string; start: string; end: string; lane: string; hours?: [string, string]; lane_order?: Expr; tone_by?: string }

export interface Entity {
  id: string;
  label: string;
  plural: string;
  prefix?: string;
  title?: string;
  subtitle?: string;
  group?: string;
  icon?: string;
  hidden?: boolean;
  hide_blank?: boolean;
  nav_roles?: string[];
  search?: string[];
  match?: string[];
  list?: { columns?: string[]; sort?: string | { field: string; dir?: string }; filters?: { id: string; label: string; where?: string }[] };
  fields: Field[];
  fieldMap: Record<string, Field>;
  collections: Collection[];
  collectionMap: Record<string, Collection>;
  rules: Rule[];
  alerts: Alert[];
  automations: Automation[];
  actions: Transition[];
  access: Record<string, AccessRule>;
  workflow?: Workflow;
  schedule?: Schedule;
}

export interface Role { id: string; label: string; default: 'all' | 'read' | 'none'; hide_types?: string[]; hide_fields?: string[] }

export interface DocumentDef { id: string; label: string; entity: string; roles?: string[]; when?: Expr; template: string }

export interface Widget {
  id: string;
  type: 'metric' | 'bar' | 'trend' | 'table' | 'queue' | 'schedule';
  label: string;
  entity: string;
  roles?: string[];
  where?: string;
  value?: string;
  alert_when?: string;
  group?: string;
  sort?: string;
  limit?: number;
  target?: number;
  columns?: string[];
  actions?: string[];
  day?: string;
  only_used_lanes?: boolean;
  format?: string;
  help?: string;
}
export interface Dashboard { id: string; label: string; roles?: string[]; widgets: Widget[] }

export interface ColumnSpec { from?: string[]; when?: string; patterns?: [string, string][]; map?: Record<string, unknown>; default?: unknown; person?: boolean }
export interface ImportDef {
  id: string;
  label: string;
  entity: string;
  file: string;
  roles?: string[];
  columns?: Record<string, string[] | ColumnSpec>;
  key?: string[];
  merge?: 'fill';
  dmy?: boolean;
  year?: number;
  set?: Record<string, unknown>;
  skip_if?: string;
}

export interface Step {
  as?: string;
  today?: string;
  find?: string;
  where?: string;
  save?: string;
  create?: string;
  values?: Record<string, unknown>;
  expect_error?: string;
  update?: string;
  do?: string;
  on?: string;
  input?: Record<string, unknown>;
  expect?: string | boolean;
  is?: Record<string, unknown>;
  check?: string;
  can?: string;
  sees?: string;
  count?: number;
  hidden?: string;
  daily?: boolean;
  inbox?: string;
  contains?: string | string[];
  doc?: string;
  quiet?: boolean;
}
export interface TestCase { name: string; today?: string; as?: string; steps: Step[] }

export interface AppInfo {
  name: string;
  client?: string;
  description?: string;
  brand?: string;
  brand_dark?: string;
  accent?: string;
  logo?: string;
  tabs?: string[];
  admin_roles?: string[];
  nightly_label?: string;
  demo_now?: string;
}

export interface Settings { holidays?: string[]; test_today?: string; [k: string]: unknown }

export interface Spec {
  app: AppInfo;
  settings: Settings;
  roles: Role[];
  users: User[];
  entities: Entity[];
  documents: DocumentDef[];
  dashboards: Dashboard[];
  imports: ImportDef[];
  tests: TestCase[];
  seed?: Record<string, Record<string, unknown>[]>;
  setup?: Step[];
  roleMap: Record<string, Role>;
  entityMap: Record<string, Entity>;
  __normalized?: boolean;
}

export type SpecInput = Partial<Spec> & Record<string, unknown>;
