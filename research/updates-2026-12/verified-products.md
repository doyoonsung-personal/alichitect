# Product facts verified on official pages, 2026-12-08

Read by the orchestrator on the international site (`alibabacloud.com`), not from a search summary. `report-products.md` is the research that pointed at these pages; anything in it that this note does not repeat is unverified and was not used.

## Applied to the catalog

| Catalog entry | Fact | Source |
|---|---|---|
| `kvcachestore` (new) | "a high-performance storage product that Alibaba Cloud launched for large language model (LLM) inference workloads"; multi-tier KV cache storage that lowers time to first token; deployed apart from compute. Pay-as-you-go on configured capacity and duration, settled hourly. The endpoint list has Singapore `ap-southeast-1` as the only international region. | https://www.alibabacloud.com/help/en/kvcachestore/product-overview/what-is-kvcachestore (updated 2026-10-27), https://www.alibabacloud.com/help/en/kvcachestore/frequently-asked-questions, https://www.alibabacloud.com/help/doc-detail/3058113.html |
| `nas` | AgenticFS: "a serverless file storage service built for AI agent scenarios. A single file system manages up to 1,000,000 AgenticSpaces"; billed on peak storage capacity per hour, pay-as-you-go; zones Hong Kong C, Singapore A, Johor A, Virginia A. | https://www.alibabacloud.com/help/en/nas/product-overview/agenticfs-overview (updated 2026-12-07) |
| `oss` | OSS Vectors (vector buckets): Standard mode "Serverless; commercially available"; Fusion mode in invitational preview, Jakarta only; billed on vector storage and data scanned. | https://www.alibabacloud.com/help/en/oss/user-guide/overview-vector-bucket |
| `polardb` | PolarDB Agent Memory: "a managed service for building dedicated long-term memory for AI agents and is 100% compatible with the open-source Mem0 system". | https://www.alibabacloud.com/help/en/polardb/polardb-for-mysql/what-is-polardb-agent-memory |
| `waf` | Agentic WAF launched 2026-11-13 (UTC+8): adds Agentic Protection Rules and AI Engine; every new WAF 3.0 instance is Agentic WAF; the subscription Basic Edition is closed to new purchases; existing instances keep working and can upgrade. | Service notice 2278, https://www.alibabacloud.com/notice/detail?id=2278 |
| `cloud-firewall` | "The Agentic mode of Billing Method 2.0 was released on December 1, 2026. New purchases now default to the Agentic mode"; existing users can keep their original method. | https://www.alibabacloud.com/help/en/cloud-firewall/cloudfirewall/product-overview/subscription |
| `alb` | ALB Extensible Edition: dynamic forwarding, public access through EIPs and Internet Shared Bandwidth, LCU pricing; public preview ended. | https://www.alibabacloud.com/help/en/slb/application-load-balancer/alb-extensible-edition-overview |
| `eip` | Internet Shared Bandwidth "enables region-level bandwidth sharing and reuse" across EIPs in one region; pay-as-you-go only, pay-by-data-transfer. | https://www.alibabacloud.com/help/en/internet-shared-bandwidth/product-overview/what-is-internet-shared-bandwidth, https://www.alibabacloud.com/help/en/internet-shared-bandwidth/product-overview/billing-overview/ |
| `token-plan` | Personal Edition per month: Lite $6 (20,000 credits), Essential $10 (45,000), Standard $18 (80,000), Pro $43 (200,000); extra bundle $15 per 20,000 credits. Supported models include qwen4-max and qwen3.8-max. Team prices were not shown as text on the Team page and were not re-checked. | https://www.alibabacloud.com/help/en/model-studio/token-plan-personal-overview |
| `agentloop` | Memory Store, Experience Library and Optimization Tasks bill model usage in AI Credits from 2026-12-07 00:00 (UTC+8). | Service notice 2312, https://www.alibabacloud.com/notice/detail?id=2312 |

## Already covered, no change needed

- `agentbay`: closed to new customers on 2026-11-02 with successor `agent-sandbox` (already in the catalog).
- EMR Serverless Spark, EMR Serverless StarRocks, PolarDB-X, Tablestore agent memory: already aliases or notes of `emr`, `polardb`, `tablestore`.

## Regions

- Global Locations page: "109 availability zones in 32 regions"; Netherlands (Amsterdam), 2 zones, released 2026; "SAU (Riyadh - Partner Region)", 2 zones, released 2022. https://www.alibabacloud.com/en/global-locations
- The ECS price files (version 2.0.431) price Amsterdam `eu-west-3`, Riyadh `me-central-1` and `us-southeast-1` (Atlanta). Atlanta is not on the Global Locations page.
- Decision: Amsterdam becomes an open region and gets rates; Riyadh stays as it was; Atlanta is left out.

## Not applied

- PolarDB Agentic Database (MySQL and PostgreSQL): the international pages named in the research did not load as such a page (one 404, one a different page). Not added.
- KVCacheStore's launch date, and its regions beyond the endpoint list.
- Aidge, Smart Studio, Quota Center, Salesforce on Alibaba Cloud, AgentTeams: left out on purpose (not diagram components for this builder, or being merged into AgentCore).
- The smaller rows of the research's "Changes to listed products" table (Security Center, DSC, DAS, Hologres, MaxCompute, Tair, DMS, Elasticsearch, MSE, OpenSearch, AnalyticDB, AI Gateway, CloudMonitor, CLB, ACK, VPC): feature or billing details that do not change what the builder draws; not checked and not applied.
