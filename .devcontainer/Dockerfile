FROM mcr.microsoft.com/devcontainers/typescript-node:1-22-bookworm

# Azure Functions Core Tools v4; the host needs ICU and the .NET runtime deps
RUN apt-get update \
    && apt-get install -y --no-install-recommends libicu72 libssl3 \
    && rm -rf /var/lib/apt/lists/*

USER node
RUN npm config set prefix /home/node/.npm-global \
    && npm install -g azure-functions-core-tools@4 --unsafe-perm true
ENV PATH="/home/node/.npm-global/bin:${PATH}"
