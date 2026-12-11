#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { TradeBackendStack } from "../lib/trade-backend-stack";

const app = new cdk.App();

const region =
  process.env.CDK_DEFAULT_REGION || process.env.AWS_REGION || "ap-southeast-2";

new TradeBackendStack(app, "TradeBackendStack", {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT || "872738227504",
    region,
  },
  description: `TRADe hybrid backend (${region}): S3 + CloudFront media, HTTP API + Lambda, EventBridge crons.`,
});
