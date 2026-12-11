import { app } from "@azure/functions";
import * as E from "fp-ts/lib/Either.js";
import * as TE from "fp-ts/lib/TaskEither.js";
import { GetCardsFn } from "../dist/functions/get-cards.js";
import { GetVouchersFn } from "../dist/functions/get-vouchers.js";
import { AuthorizeFn } from "../dist/functions/authorize.js";
import { GetYearsFn } from "../dist/functions/get-years.js";
import { GetCardRequestsFn } from "../dist/functions/get-requests.js";
import { PostCardRequestsFn } from "../dist/functions/post-requests.js";
import { QueueStorage } from "../dist/utils/queue.js";
import {
  assignedYearsKey,
  creditsKey,
  expirationsKey,
  config,
  cosmosDbClient,
  fiscalCode,
  queueService,
  redisClientFactory,
} from "./resources.mjs";

const deps = {
  config,
  cosmosDbClient,
  redisClientFactory,
  queueStorage: new QueueStorage(config, queueService),
  cdcClientEnvironmentRouter: {
    getClient: (citizen) => ({
      getCdcCardsTE: () =>
        TE.tryCatch(async () => {
          if (citizen !== fiscalCode) return [];
          const redis = await redisClientFactory.getInstance();
          const expirations = await redis.hGetAll(expirationsKey);
          const credits = await redis.hGetAll(creditsKey);
          return (await redis.sMembers(assignedYearsKey))
            .sort()
            .map((year) => ({
              year,
              card_name: `Carta della Cultura ${year}`,
              status: "ACTIVE",
              expiration_date:
                expirations[year] ?? config.CDC_USAGE_END_DATE,
              residual_amount: Number(credits[year] ?? 0),
            }));
        }, E.toError),
      getCdcVouchersTE: () => TE.right([]),
    }),
  },
  // IO Services is outside the registration boundary: this citizen opted in.
  servicesClient: {
    getServiceActivationByPOST: async ({ payload }) =>
      E.right({
        status: 200,
        value: {
          ...payload,
          service_id: "local-cdc",
          status: "ACTIVE",
          version: 1,
        },
      }),
  },
};
for (const [name, method, route, handler] of [
  ["Authorize", "GET", "authorize", AuthorizeFn],
  ["GetYears", "GET", "years", GetYearsFn],
  ["GetCards", "GET", "cards", GetCardsFn],
  ["GetVouchers", "GET", "vouchers", GetVouchersFn],
  ["GetCardRequests", "GET", "card-requests", GetCardRequestsFn],
  ["PostCardRequests", "POST", "card-requests", PostCardRequestsFn],
]) {
  app.http(name, {
    methods: [method],
    route,
    authLevel: "anonymous",
    handler: handler(deps),
  });
}
app.http("LocalWalletStatus", {
  methods: ["GET"],
  route: "local-wallet-status",
  authLevel: "anonymous",
  handler: async () => {
    const redis = await redisClientFactory.getInstance();
    const count = await redis.sCard(assignedYearsKey);
    const dates = Object.values(await redis.hGetAll(expirationsKey));
    return count === 0
      ? { status: 404, jsonBody: { message: "No local assignment" } }
      : {
          status: 200,
          jsonBody: {
            number_of_cards: count,
            expiration_date:
              dates.sort()[0] ?? config.CDC_USAGE_END_DATE,
          },
        };
  },
});
