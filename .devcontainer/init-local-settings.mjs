// Creates <app>/local.settings.json from the example, wired to the compose sidecars. Never overwrites an existing file.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const appDir = process.argv[2];
const target = join(appDir, "local.settings.json");

if (existsSync(target)) {
    console.log(`${target} already exists, skipping`);
    process.exit(0);
}

const azuriteConnectionString =
    "DefaultEndpointsProtocol=http;AccountName=devstoreaccount1;" +
    "AccountKey=Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==;" +
    "BlobEndpoint=http://azurite:10000/devstoreaccount1;" +
    "QueueEndpoint=http://azurite:10001/devstoreaccount1;" +
    "TableEndpoint=http://azurite:10002/devstoreaccount1;";

// Required by src/config.ts but missing from the example files
const requiredPlaceholders = [
    "CDC_CARDS_EXPIRATION_DATE",
    "CDC_USAGE_START_DATE",
    "CDC_USAGE_END_DATE",
    "ENCRYPTION_PUBLIC_KEY_TEST",
    "JWT_PRIVATE_KEY_TEST",
    "TEST_USERS",
];

const backendOnly = {
    AUDIT_LOG_CONNECTION_STRING: azuriteConnectionString,
    CARD_REQUEST_QUEUE_NAME: "card-requests",
    CDC_REGISTRATION_START_DATE: "",
    CDC_REGISTRATION_END_DATE: "",
    PAGOPA_IDP_KEYS_BASE_URL: "",
    // The queue trigger resolves the "STORAGE_ACCOUNT" connection; a connection string works with Azurite
    STORAGE_ACCOUNT: azuriteConnectionString,
    STORAGE_ACCOUNT__queueServiceUri: "http://azurite:10001/devstoreaccount1",
    REDIS_URL: "redis",
    REDIS_PORT: "6379",
    REDIS_PASSWORD: "local",
    REDIS_TLS_ENABLED: "false",
    REDIS_CLUSTER_ENABLED: "false",
};

const settings = JSON.parse(
    readFileSync(join(appDir, "local.settings.json.example"), "utf8"),
);

const values = { ...settings.Values, AzureWebJobsStorage: azuriteConnectionString };
for (const key of requiredPlaceholders) {
    values[key] ??= "";
}
if (appDir.endsWith("backend-func")) {
    Object.assign(values, backendOnly);
}
settings.Values = values;

writeFileSync(target, `${JSON.stringify(settings, null, 2)}\n`);
console.log(`Created ${target}`);
