import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  assignedYearsKey,
  config,
  cosmosDbClient,
  creditsKey,
  expirationsKey,
  fiscalCode,
  queueService,
  redisClientFactory,
  storageConnection,
} from "./resources.mjs";

const database = cosmosDbClient.database(config.COSMOSDB_CDC_DATABASE_NAME);
const queue = queueService.getQueueClient(config.CARD_REQUEST_QUEUE_NAME);
switch (process.argv[2]) {
  case "init":
    await cosmosDbClient.databases.createIfNotExists({ id: database.id });
    for (const id of ["card-requests", "requests-audit"]) {
      await database.containers.createIfNotExists({
        id,
        partitionKey: "/fiscalCode",
      });
    }
    await queue.createIfNotExists();
    break;
  case "session": {
    const redis = await redisClientFactory.getInstance();
    try {
      const id = randomUUID();
      const token = randomUUID();
      const usage =
        process.argv[3] === "auto" && (await redis.sCard(assignedYearsKey)) > 0;
      await redis
        .multi()
        .setEx(`session-${id}`, 1800, token)
        .setEx(`route-${id}`, 1800, usage ? "USAGE" : "REGISTRATION")
        .setEx(
          token,
          1800,
          JSON.stringify({
            fiscal_code: fiscalCode,
            given_name: "Test",
            family_name: "Locale",
          }),
        )
        .exec();
      console.log(id);
    } finally {
      await redis.quit();
    }
    break;
  }
  case "assign":
  case "verify": {
    const year = process.argv[3];
    assert.ok(year, "Pass the year submitted by the web UI");
    const { resources } = await database
      .container("requests-audit")
      .items.readAll({ partitionKey: fiscalCode })
      .fetchAll();
    const { peekedMessageItems } = await queue.peekMessages({
      numberOfMessages: 32,
    });
    const messages = peekedMessageItems.map(({ messageText }) =>
      JSON.parse(Buffer.from(messageText, "base64").toString("utf8")),
    );
    const audit = resources.find(
      (a) =>
        a.years.includes(year) &&
        messages.some(
          (m) =>
            m.request_id === a.requestId &&
            m.fiscal_code === a.fiscalCode &&
            m.request_date === a.requestDate &&
            m.years.includes(year),
        ),
    );
    assert.ok(
      audit,
      "No matching audit and pending message for this citizen and year",
    );
    console.log(
      `Verified ${year}: requests-audit and pending-requests, requestId=${audit.requestId}`,
    );
    if (process.argv[2] === "assign") {
      const redis = await redisClientFactory.getInstance();
      try {
        const added = await redis.sAdd(assignedYearsKey, year);
        console.log(
          `${year}: ${added ? "assigned locally" : "already assigned locally"}`,
        );
      } finally {
        await redis.quit();
      }
    }
    break;
  }
  case "reset": {
    for (const id of ["card-requests", "requests-audit"]) {
      const container = database.container(id);
      const { resources } = await container.items
        .readAll({ partitionKey: fiscalCode })
        .fetchAll();
      for (const item of resources) {
        await container.item(item.id, fiscalCode).delete();
      }
      console.log(`${id}: ${resources.length} removed`);
    }
    await queue.clearMessages();
    const redis = await redisClientFactory.getInstance();
    try {
      await redis.del([assignedYearsKey, expirationsKey, creditsKey]);
    } finally {
      await redis.quit();
    }
    console.log("Queue cleared, assignments removed");
    break;
  }
  case "unassign": {
    const year = process.argv[3];
    assert.ok(year, "Use: unassign YEAR|all");
    const redis = await redisClientFactory.getInstance();
    try {
      if (year === "all") {
        await redis.del([assignedYearsKey, expirationsKey, creditsKey]);
        console.log("All local assignments removed");
      } else {
        const removed = await redis.sRem(assignedYearsKey, year);
        await redis.hDel(expirationsKey, year);
        await redis.hDel(creditsKey, year);
        console.log(`${year}: ${removed ? "unassigned" : "was not assigned"}`);
      }
    } finally {
      await redis.quit();
    }
    break;
  }
  case "credit": {
    const [, , , year, amount] = process.argv;
    assert.ok(year && amount, "Use: credit YEAR AMOUNT (e.g. 500)");
    assert.ok(Number(amount) >= 0, `Invalid amount: ${amount}`);
    const redis = await redisClientFactory.getInstance();
    try {
      assert.ok(
        await redis.sIsMember(assignedYearsKey, year),
        `Card ${year} is not assigned`,
      );
      await redis.hSet(creditsKey, year, String(Number(amount)));
      console.log(`${year}: residual credit ${Number(amount)}`);
    } finally {
      await redis.quit();
    }
    break;
  }
  case "expire": {
    const [, , , year, date] = process.argv;
    assert.ok(year && date, "Use: expire YEAR ISO_DATE (e.g. 2026-12-31)");
    assert.ok(!Number.isNaN(Date.parse(date)), `Invalid date: ${date}`);
    const redis = await redisClientFactory.getInstance();
    try {
      assert.ok(
        await redis.sIsMember(assignedYearsKey, year),
        `Card ${year} is not assigned`,
      );
      await redis.hSet(expirationsKey, year, new Date(date).toISOString());
      console.log(`${year}: expires ${new Date(date).toISOString()}`);
    } finally {
      await redis.quit();
    }
    break;
  }
  case "start": {
    const result = spawnSync(
      "func",
      ["start", "--port", "7072", "--cors", "http://127.0.0.1:5173"],
      {
        stdio: "inherit",
        env: {
          ...process.env,
          FUNCTIONS_WORKER_RUNTIME: "node",
          AzureWebJobsStorage: storageConnection,
          AzureWebJobsSecretStorageType: "files",
        },
      },
    );
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
    break;
  }
  default:
    throw new Error("Use init, session, start, verify YEAR, assign YEAR, unassign YEAR|all, reset, expire or credit YEAR DATE");
}
