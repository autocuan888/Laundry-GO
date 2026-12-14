import { neon } from '@neondatabase/serverless';

// Dipanggil sebagai tagged template: sql`select * from orders where id = ${id}`
export const sql = (...args) => neon(process.env.DATABASE_URL)(...args);
