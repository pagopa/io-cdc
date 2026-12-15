import { CosmosClient } from "@azure/cosmos";
import { QueueServiceClient } from "@azure/storage-queue";
import { readFileSync } from "node:fs";
import { RedisClientFactory } from "../dist/utils/redis.js";

const key = readFileSync(new URL(".local/key", import.meta.url), "utf8").trim();
export const config = {
  CDC_REGISTRATION_START_DATE: "2020-01-01",
  CDC_REGISTRATION_END_DATE: "2099-01-01",
  CDC_USAGE_START_DATE: "2020-01-01",
  CDC_USAGE_END_DATE:
    process.env.CDC_USAGE_END_DATE ?? "2030-06-30T12:00:00.000Z",
  COSMOSDB_CDC_DATABASE_NAME: "cdc-registration-local",
  CARD_REQUEST_QUEUE_NAME: "pending-requests",
  REDIS_URL: "127.0.0.1",
  REDIS_PORT: "16379",
  REDIS_TLS_ENABLED: false,
  DEFAULT_ROUTE: "REGISTRATION",
  TEST_USERS: "",
};
export const storageConnection = [
  "DefaultEndpointsProtocol=http",
  "AccountName=localcdc",
  `AccountKey=${key}`,
  "BlobEndpoint=http://127.0.0.1:11000/localcdc",
  "QueueEndpoint=http://127.0.0.1:11001/localcdc",
].join(";");
export const cosmosDbClient = new CosmosClient({
  endpoint: "http://127.0.0.1:18081",
  key,
  connectionPolicy: { enableEndpointDiscovery: false },
});
export const queueService =
  QueueServiceClient.fromConnectionString(storageConnection);
export const redisClientFactory = new RedisClientFactory(config);
export const fiscalCode = "AAABBB00C00D000E";
export const expirationsKey = `local-issuer:expirations:${fiscalCode}`;
export const creditsKey = `local-issuer:credits:${fiscalCode}`;
export const assignedYearsKey = `local-issuer:assigned-years:${fiscalCode}`;
