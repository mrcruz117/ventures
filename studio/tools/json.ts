export type Json = string | number | boolean | null | Json[] | { [k: string]: Json | undefined };
export type Obj = { [k: string]: Json | undefined };
