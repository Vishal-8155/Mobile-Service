import * as path from "node:path";
import * as cdk from "aws-cdk-lib";
import * as apigatewayv2 from "aws-cdk-lib/aws-apigatewayv2";
import * as integrations from "aws-cdk-lib/aws-apigatewayv2-integrations";
import * as budgets from "aws-cdk-lib/aws-budgets";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as events from "aws-cdk-lib/aws-events";
import * as targets from "aws-cdk-lib/aws-events-targets";
import * as iam from "aws-cdk-lib/aws-iam";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as nodejs from "aws-cdk-lib/aws-lambda-nodejs";
import * as logs from "aws-cdk-lib/aws-logs";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as s3n from "aws-cdk-lib/aws-s3-notifications";
import { Construct } from "constructs";

const REPO_ROOT = path.resolve(__dirname, "..", "..");

function prismaBundlingHooks(): nodejs.ICommandHooks {
  const copyScript = [
    "const fs=require('fs'),p=require('path');",
    "const src=p.join(process.argv[1],'node_modules','.prisma','client');",
    "const dst1=p.join(process.argv[2],'.prisma','client');",
    "const dst2=p.join(process.argv[2],'prisma');",
    "if(fs.existsSync(src)){",
    "fs.mkdirSync(dst1,{recursive:true});",
    "fs.mkdirSync(dst2,{recursive:true});",
    "for(const f of fs.readdirSync(src)){",
    "if(f==='schema.prisma'){fs.copyFileSync(p.join(src,f),p.join(dst1,f));fs.copyFileSync(p.join(src,f),p.join(dst2,f));}",
    "if(f.includes('linux-arm64')&&f.endsWith('.node'))fs.copyFileSync(p.join(src,f),p.join(dst1,f));",
    "}",
    "}",
  ].join("");

  return {
    beforeBundling: () => [],
    beforeInstall: () => [],
    afterBundling: (_inputDir: string, outputDir: string) => [
      `node -e "${copyScript}" "${REPO_ROOT}" "${outputDir}"`,
    ],
  };
}

export class TradeBackendStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const rawAppOrigins = String(
      this.node.tryGetContext("appOrigins") ||
        process.env.NEXT_PUBLIC_APP_URLS ||
        this.node.tryGetContext("appOrigin") ||
        process.env.NEXT_PUBLIC_APP_URL ||
        "https://your-domain.vercel.app"
    );

    const parsedOrigins: string[] = Array.from(
      new Set(
        rawAppOrigins
          .split(",")
          .map((origin) => origin.trim().replace(/\/+$/, ""))
          .filter(Boolean)
          .concat("http://localhost:3000")
      )
    );
    const appOrigin: string = parsedOrigins[0] || "https://your-domain.vercel.app";

    const budgetEmail =
      this.node.tryGetContext("budgetEmail") ||
      process.env.AWS_BUDGET_EMAIL ||
      "";

    const enableCdn =
      this.node.tryGetContext("enableCdn") === "true" ||
      process.env.ENABLE_CLOUDFRONT === "true";

    // Parameter references resolved at deploy time (never committed in templates)
    const dbUrlParam = new cdk.CfnParameter(this, "DatabaseUrl", {
      type: "String",
      noEcho: true,
      default: "",
      description: "Supabase Transaction Pooler URL (port 6543)",
    });

    const authSecretParam = new cdk.CfnParameter(this, "AuthSecret", {
      type: "String",
      noEcho: true,
      default: "",
      description: "Shared AUTH_SECRET matching Vercel frontend JWT cookies",
    });

    // 1. Private Encrypted S3 Media Bucket
    const mediaBucket = new s3.Bucket(this, "TradeMediaBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      lifecycleRules: [
        {
          id: "AbortIncompleteMultipartUploads",
          abortIncompleteMultipartUploadAfter: cdk.Duration.days(7),
        },
        {
          id: "TransitionCatalogToIA",
          prefix: "catalog/",
          transitions: [
            {
              storageClass: s3.StorageClass.INFREQUENT_ACCESS,
              transitionAfter: cdk.Duration.days(90),
            },
          ],
        },
      ],
      cors: [
        {
          allowedMethods: [
            s3.HttpMethods.PUT,
            s3.HttpMethods.GET,
            s3.HttpMethods.HEAD,
          ],
          allowedOrigins: parsedOrigins,
          allowedHeaders: ["*"],
          maxAge: 3600,
        },
      ],
    });

    // 2. Optional CloudFront CDN via Origin Access Control (public edge cache for /catalog/* only)
    // Enable via `-c enableCdn=true` after AWS Support verifies CloudFront on new accounts.
    let mediaCdnUrl = "";
    if (enableCdn) {
      const oac = new cloudfront.S3OriginAccessControl(this, "TradeMediaOAC", {
        signing: cloudfront.Signing.SIGV4_ALWAYS,
      });

      const mediaOrigin = origins.S3BucketOrigin.withOriginAccessControl(
        mediaBucket,
        { originAccessControl: oac }
      );

      const mediaCdn = new cloudfront.Distribution(this, "TradeMediaCdn", {
        comment: "TRADe catalog image CDN (S3 origin)",
        defaultBehavior: {
          origin: mediaOrigin,
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
        },
        additionalBehaviors: {
          "/catalog/*": {
            origin: mediaOrigin,
            viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
            allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
            cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
            compress: true,
          },
        },
      });

      // Restrict CloudFront OAC bucket access to catalog/* so kyc/* & evidence/* stay strictly gated
      mediaBucket.addToResourcePolicy(
        new iam.PolicyStatement({
          sid: "AllowCloudFrontReadCatalogOnly",
          effect: iam.Effect.ALLOW,
          principals: [new iam.ServicePrincipal("cloudfront.amazonaws.com")],
          actions: ["s3:GetObject"],
          resources: [mediaBucket.arnForObjects("catalog/*")],
          conditions: {
            StringEquals: {
              "AWS:SourceArn": `arn:aws:cloudfront::${this.account}:distribution/${mediaCdn.distributionId}`,
            },
          },
        })
      );

      mediaCdnUrl = `https://${mediaCdn.distributionDomainName}`;
    }

    const commonBundling: nodejs.BundlingOptions = {
      minify: true,
      sourceMap: true,
      target: "node22",
      format: nodejs.OutputFormat.CJS,
      externalModules: [],
      commandHooks: prismaBundlingHooks(),
    };

    const apiLogs = new logs.LogGroup(this, "TradeApiLogs", {
      retention: logs.RetentionDays.TWO_WEEKS,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // 3. Backend API Lambda (arm64 Graviton, outside VPC -> $0 NAT Gateway)
    const apiFn = new nodejs.NodejsFunction(this, "TradeApiFunction", {
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 512,
      timeout: cdk.Duration.seconds(29),
      entry: path.join(REPO_ROOT, "backend", "src", "api.ts"),
      handler: "handler",
      projectRoot: REPO_ROOT,
      depsLockFilePath: path.join(REPO_ROOT, "package-lock.json"),
      logGroup: apiLogs,
      bundling: commonBundling,
      environment: {
        NODE_ENV: "production",
        DATABASE_URL: dbUrlParam.valueAsString,
        AUTH_SECRET: authSecretParam.valueAsString,
        NEXT_PUBLIC_APP_URL: appOrigin,
        NEXT_PUBLIC_APP_URLS: parsedOrigins.join(","),
        AWS_S3_BUCKET: mediaBucket.bucketName,
        CLOUDFRONT_MEDIA_URL: mediaCdnUrl,
      },
    });

    mediaBucket.grantReadWrite(apiFn);

    // 4. API Gateway HTTP API (~70% lower per-request cost than REST API + built-in throttling)
    const httpApi = new apigatewayv2.HttpApi(this, "TradeHttpApi", {
      apiName: "trade-backend-api",
      corsPreflight: {
        allowCredentials: true,
        allowHeaders: ["content-type", "authorization"],
        allowMethods: [
          apigatewayv2.CorsHttpMethod.GET,
          apigatewayv2.CorsHttpMethod.POST,
          apigatewayv2.CorsHttpMethod.OPTIONS,
        ],
        allowOrigins: parsedOrigins,
      },
    });

    const apiIntegration = new integrations.HttpLambdaIntegration(
      "TradeApiLambdaIntegration",
      apiFn
    );

    httpApi.addRoutes({
      path: "/api/{proxy+}",
      methods: [apigatewayv2.HttpMethod.ANY],
      integration: apiIntegration,
    });

    const cfnStage = httpApi.defaultStage?.node.defaultChild as
      | apigatewayv2.CfnStage
      | undefined;
    if (cfnStage) {
      cfnStage.defaultRouteSettings = {
        throttlingRateLimit: 100,
        throttlingBurstLimit: 200,
      };
    }

    // 5. Async S3 Catalog EXIF Stripper Lambda (triggered on catalog/* upload)
    const imageWorkerLogs = new logs.LogGroup(this, "TradeImageWorkerLogs", {
      retention: logs.RetentionDays.TWO_WEEKS,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const imageWorkerFn = new nodejs.NodejsFunction(this, "TradeImageWorker", {
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 512,
      timeout: cdk.Duration.seconds(30),
      entry: path.join(REPO_ROOT, "backend", "src", "s3-image-worker.ts"),
      handler: "handler",
      projectRoot: REPO_ROOT,
      depsLockFilePath: path.join(REPO_ROOT, "package-lock.json"),
      logGroup: imageWorkerLogs,
      bundling: {
        minify: true,
        sourceMap: true,
        target: "node22",
        format: nodejs.OutputFormat.CJS,
      },
      environment: {
        NODE_ENV: "production",
      },
    });

    mediaBucket.grantReadWrite(imageWorkerFn);
    mediaBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3n.LambdaDestination(imageWorkerFn),
      { prefix: "catalog/" }
    );

    // 6. Scheduled Maintenance Lambda (replaces external cron HTTP polling)
    const cronLogs = new logs.LogGroup(this, "TradeCronLogs", {
      retention: logs.RetentionDays.TWO_WEEKS,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const cronFn = new nodejs.NodejsFunction(this, "TradeCronFunction", {
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 256,
      timeout: cdk.Duration.seconds(60),
      entry: path.join(REPO_ROOT, "backend", "src", "cron.ts"),
      handler: "handler",
      projectRoot: REPO_ROOT,
      depsLockFilePath: path.join(REPO_ROOT, "package-lock.json"),
      logGroup: cronLogs,
      bundling: commonBundling,
      environment: {
        NODE_ENV: "production",
        DATABASE_URL: dbUrlParam.valueAsString,
      },
    });

    new events.Rule(this, "TradeTwelveHourMaintenanceRule", {
      schedule: events.Schedule.rate(cdk.Duration.hours(12)),
      targets: [
        new targets.LambdaFunction(cronFn, {
          event: events.RuleTargetInput.fromObject({ task: "all" }),
          retryAttempts: 2,
        }),
      ],
    });

    // 7. Monthly $5 Cost Budget Alert (optionally subscribed if AWS_BUDGET_EMAIL is supplied)
    if (budgetEmail) {
      new budgets.CfnBudget(this, "TradeMonthlyCostBudget", {
        budget: {
          budgetName: "trade-aws-monthly-limit",
          budgetLimit: { amount: 5, unit: "USD" },
          timeUnit: "MONTHLY",
          budgetType: "COST",
        },
        notificationsWithSubscribers: [
          {
            notification: {
              notificationType: "ACTUAL",
              comparisonOperator: "GREATER_THAN",
              threshold: 80,
              thresholdType: "PERCENTAGE",
            },
            subscribers: [{ subscriptionType: "EMAIL", address: budgetEmail }],
          },
          {
            notification: {
              notificationType: "FORECASTED",
              comparisonOperator: "GREATER_THAN",
              threshold: 100,
              thresholdType: "PERCENTAGE",
            },
            subscribers: [{ subscriptionType: "EMAIL", address: budgetEmail }],
          },
        ],
      });
    }

    // Stack Outputs for Vercel env wiring
    new cdk.CfnOutput(this, "BackendApiUrl", {
      value: httpApi.apiEndpoint,
      description: "Set BACKEND_API_URL in Vercel to proxy /api/* routes to AWS",
    });

    new cdk.CfnOutput(this, "MediaBucketName", {
      value: mediaBucket.bucketName,
      description: "Set AWS_S3_BUCKET in Vercel & Lambda",
    });

    if (mediaCdnUrl) {
      new cdk.CfnOutput(this, "CloudFrontMediaUrl", {
        value: mediaCdnUrl,
        description: "Set CLOUDFRONT_MEDIA_URL in Vercel & Lambda",
      });
    }
  }
}
