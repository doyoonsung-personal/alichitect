# Regional prices verified on official sources, 2026-12-08

Everything here was read by the orchestrator directly from the official source named, not from a search summary. All prices are USD list prices on the international site.

## 1. ECS instances, ESSD disks, internet traffic: the ECS price files

The international ECS price list (https://www.alibabacloud.com/en/product/ecs-pricing-list/en) loads these files. The version is in the path.

- `https://g.alicdn.com/aliyun/ecs-price-info-intl/2.0.431/price/js_price/filter_price/instanceTypePrice_2.js` (10.5 MB)
- `https://g.alicdn.com/aliyun/ecs-price-info-intl/2.0.431/price/js_price/disk_price/diskPrice.js`
- `https://g.alicdn.com/aliyun/ecs-price-info-intl/2.0.431/price/js_price/bandwidth_price/bandWidthPrice.js`

Each file is `var <name> = { ...JSON... }`. Parse the text between the first `{` and the last `}` as JSON. Never execute the file.

**Instances.** `instanceTypePrice_2.linux[<regionId>]` holds one key with the region's display name (a string) and several family-group keys. Each group has `.vpc.true`: an array of rows. In a row, `[0]` is the instance type, `[4]` vCPUs, `[5]` RAM in GiB, `[8][0]` the standard pay-as-you-go price per hour and `[8][1]` the standard subscription price per month. Index `[6]` holds discounted prices: do not use it.

**Disks.** `diskPrice[<regionId>].data100G` is an array of rows `[region, "data", "100", category, [monthly, hourly], level]`. ESSD rows have category `cloud_essd` and level `PL0` or `PL1`; the prices are for 100 GiB.

**Internet traffic.** `bandWidthPrice[<regionId>].bandWidthValue` is an array of rows `[region, n, unit, price]`. The row with unit `GB` is the pay-by-traffic price per GB.

**Checks made.**

- The repo's snapshot `packages/core/catalog/ecs-budget-rates.json` (version 2.0.421) equals the 2.0.421 files exactly: 288 of 288 rows.
- Between 2.0.421 and 2.0.431 no snapshot price changed (287 rows identical). One row is gone: `ecs.c8i.xlarge` in `cn-hongkong` is no longer listed. No ESSD price changed.
- Coverage of the 36 snapshot instance types in the ten open regions the snapshot lacks: Kuala Lumpur 36, Manila 36, Bangkok 36, Silicon Valley 32 (no r7), London 24 (no c7, g7, r7), Dubai 24 (no c7, g7, r7), Mexico 12 (only c8i, g8i, r8i), Johor 0, Sao Paulo 0, Paris 0.
- The 9th-generation families `c9i`, `g9i` and `r9i` (large to 4xlarge) are listed in every one of those thin regions, including Johor, Sao Paulo and Paris.
- ESSD PL0 and PL1 prices and the per-GB traffic price exist for all 17 open regions.

**Samples (2.0.431).**

| Region | ecs.g7.large per hour | ecs.g9i.large per hour | ESSD PL1 per 100 GiB-hour | Traffic per GB |
|---|---|---|---|---|
| Singapore `ap-southeast-1` | 0.108 | 0.1026 | 0.02532 | 0.081 |
| Kuala Lumpur `ap-southeast-3` | 0.0819 | 0.0778 | 0.022788 | 0.077 |
| Johor `ap-southeast-8` | not listed | 0.0778 | 0.02532 | 0.081 |
| Jakarta `ap-southeast-5` | 0.108 | 0.1026 | 0.02532 | 0.09 |
| Manila `ap-southeast-6` | 0.0972 | 0.0923 | 0.02532 | 0.081 |
| Bangkok `ap-southeast-7` | 0.1026 | 0.0975 | 0.02532 | 0.081 |
| Tokyo `ap-northeast-1` | 0.112 | 0.1064 | 0.02532 | 0.087 |
| Seoul `ap-northeast-2` | 0.106682 | 0.1014 | 0.02406 | 0.123 |
| Hong Kong `cn-hongkong` | 0.1188 | 0.1129 | 0.02786 | 0.153 |
| Virginia `us-east-1` | 0.086 | 0.0817 | 0.0211 | 0.076 |
| Silicon Valley `us-west-1` | 0.086 | 0.0817 | 0.02532 | 0.077 |
| Mexico `na-south-1` | not listed | 0.0788 | 0.02322 | 0.076 |
| Sao Paulo `sa-east-1` | not listed | 0.0946 | 0.027864 | 0.11856 |
| Frankfurt `eu-central-1` | 0.104 | 0.0988 | 0.02512 | 0.07 |
| London `eu-west-1` | not listed | 0.095 | 0.02448 | 0.07 |
| Paris `eu-west-2` | not listed | 0.0958 | 0.02512 | 0.07 |
| Dubai `me-east-1` | not listed | 0.1007 | 0.06 | 0.153 |

The traffic prices agree with the first tier of the Cloud Data Transfer table on https://www.alibabacloud.com/help/en/cdt/internet-data-transfers/ for the regions the research report read there (Singapore 0.081, Tokyo 0.087, Seoul 0.123, Frankfurt 0.070, Virginia 0.076, Dubai 0.153).

## 2. OSS: read from the rendered pricing page

Source: https://www.alibabacloud.com/en/product/oss/pricing (read 2026-12-08 from the page's own tables, one table per region tab). The Johor and Paris tables are shown in Chinese on the English page; their numbers are listed as shown.

### Standard storage, USD per GB-month

| Region | LRS (above the free 5 GB) | ZRS |
|---|---|---|
| Singapore `ap-southeast-1` | 0.0170 | 0.0200 |
| Kuala Lumpur `ap-southeast-3` | 0.0160 | 0.0180 |
| Johor `ap-southeast-8` | 0.0170 | 0.0200 |
| Jakarta `ap-southeast-5` | 0.0170 | 0.0200 |
| Manila `ap-southeast-6` | 0.0160 | not listed |
| Bangkok `ap-southeast-7` | 0.0160 | 0.0180 |
| Tokyo `ap-northeast-1` | 0.0170 | 0.0200 |
| Seoul `ap-northeast-2` | 0.0160 | not listed |
| Hong Kong `cn-hongkong` | 0.0170 | 0.0200 |
| Virginia `us-east-1` | 0.0160 | 0.0200 |
| Silicon Valley `us-west-1` | 0.0160 | 0.0200 |
| Mexico `na-south-1` | 0.0170 | not listed |
| Frankfurt `eu-central-1` | 0.0170 | 0.0200 |
| London `eu-west-1` | 0.0170 | 0.0200 |
| Paris `eu-west-2` | 0.0170 | 0.0200 |
| Dubai `me-east-1` | 0.0170 | 0.0200 |
| Sao Paulo `sa-east-1` | no table on the page | no table on the page |

The existing registered rows (Singapore LRS 0.017 and ZRS 0.020, Seoul LRS 0.016) match.

### Outbound traffic over the internet, USD per GB

The first 100 GB a month are free. The price below is the first paid tier.

| Region | First paid tier | Tier range |
|---|---|---|
| Singapore | 0.080 | 100 GB to 10 TB |
| Kuala Lumpur | 0.076 | 100 GB to 10 TB |
| Johor | 0.080 | 100 GB to 10 TB |
| Jakarta | 0.080 | 100 GB to 10 TB |
| Manila | 0.076 | 100 GB to 10 TB |
| Bangkok | 0.076 | 100 GB to 10 TB |
| Tokyo | 0.0870 | above 100 GB |
| Seoul | 0.076 | 100 GB to 10 TB |
| Hong Kong | 0.1180 | 100 GB to 10 TB |
| Virginia | 0.0760 | 100 GB to 10 TB |
| Silicon Valley | 0.0760 | 100 GB to 10 TB |
| Mexico | 0.080 | 100 GB to 10 TB |
| Frankfurt | 0.0700 | above 100 GB |
| London | 0.0700 | above 100 GB |
| Paris | 0.0700 | above 100 GB |
| Dubai | 0.299 | above 100 GB |

**Correction to the research report.** `report-region-prices.md` lists "OSS outbound internet traffic" as Singapore 0.118, Tokyo 0.120, Seoul 0.080. Those figures are the cross-region replication table for a Hong Kong source bucket, not internet egress. Use the table above.

## 3. Not verified

Everything else in `report-region-prices.md` comes from search summaries of the official pages. Its own caveat says column meanings were inferred where a summary cut a table. Do not register any of those numbers as a catalog rate without reading the page.
