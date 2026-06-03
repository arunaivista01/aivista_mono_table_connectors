import dotenv from "dotenv";

dotenv.config();

export const env = {
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/mono_table_app",
  nodeEnv: process.env.NODE_ENV ?? "development",
  activeProvider: process.env.ACTIVE_PROVIDER ?? "aws_bedrock"
};
