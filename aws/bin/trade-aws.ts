#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { TradeBackendStack } from "../lib/trade-backend-stack";

const app = new cdk.App();

new TradeBackendStack(app, "TradeBackendMumbaiStack", {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT || "097881405799",
    region: "ap-south-1",
  },
  description:
    "TRADe hybrid backend in Mumbai (ap-south-1): S3 + CloudFront media, HTTP API + Lambda Web/Event handlers, EventBridge crons, and monthly cost budget.",
});
