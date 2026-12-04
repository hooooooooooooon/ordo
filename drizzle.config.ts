import {defineConfig} from 'drizzle-kit';
export default defineConfig({schema:'./app/server/schema.ts',out:'./drizzle-generated',dialect:'sqlite',dbCredentials:{url:process.env.DESIGN_PM_DB??'data/design-pm.sqlite'}});
