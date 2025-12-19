# Log Aggregation Setup Guide

This guide provides instructions for setting up centralized log aggregation for the Service Department Management System.

## Overview

Log aggregation centralizes logs from multiple sources for:
- Centralized viewing and analysis
- Real-time monitoring and alerting
- Historical log retention
- Search and filtering capabilities
- Compliance and auditing

## Current Logging Setup

The system currently provides:
- **Structured JSON logging** - All logs in JSON format
- **File-based logging** - Daily log files with rotation
- **Log levels** - DEBUG, INFO, WARN, ERROR
- **Request tracing** - Unique request IDs for correlation
- **Performance logging** - Operation timing and metrics

## Log Aggregation Options

### Option 1: ELK Stack (Elasticsearch, Logstash, Kibana)

**Best for:** Self-hosted, full control, complex queries

**Pros:**
- Open source and free
- Powerful search and analytics
- Highly customizable
- Good for compliance

**Cons:**
- Requires significant resources
- Complex setup and maintenance
- Steep learning curve

### Option 2: AWS CloudWatch

**Best for:** AWS deployments, managed service

**Pros:**
- Fully managed
- Integrated with AWS services
- Easy setup
- Pay-as-you-go pricing

**Cons:**
- AWS-specific
- Can be expensive at scale
- Less flexible than self-hosted

### Option 3: Datadog

**Best for:** Multi-cloud, comprehensive monitoring

**Pros:**
- Easy integration
- Great UI/UX
- Logs + metrics + APM
- Good documentation

**Cons:**
- Expensive
- Vendor lock-in
- May be overkill for small deployments

### Option 4: New Relic

**Best for:** Application performance monitoring + logs

**Pros:**
- Excellent APM integration
- Good log search
- Easy setup

**Cons:**
- Expensive
- Less focused on pure log aggregation

### Option 5: Grafana Loki

**Best for:** Lightweight, Prometheus integration

**Pros:**
- Lightweight and efficient
- Integrates with Grafana
- Good for metrics + logs
- Lower resource usage

**Cons:**
- Less mature than ELK
- Smaller community
- Fewer features

## ELK Stack Setup

### Architecture

```
Application → Filebeat → Logstash → Elasticsearch → Kibana
```

### Step 1: Install Elasticsearch

```bash
# Using Docker
docker run -d \
  --name elasticsearch \
  -p 9200:9200 \
  -p 9300:9300 \
  -e "discovery.type=single-node" \
  -e "xpack.security.enabled=false" \
  docker.elastic.co/elasticsearch/elasticsearch:8.11.0

# Or using Docker Compose
version: '3.8'
services:
  elasticsearch:
    image: docker.elastic.co/elasticsearch/elasticsearch:8.11.0
    environment:
      - discovery.type=single-node
      - xpack.security.enabled=false
    ports:
      - "9200:9200"
    volumes:
      - elasticsearch-data:/usr/share/elasticsearch/data

volumes:
  elasticsearch-data:
```

### Step 2: Install Logstash

```bash
# Using Docker
docker run -d \
  --name logstash \
  -p 5044:5044 \
  -v $(pwd)/logstash.conf:/usr/share/logstash/pipeline/logstash.conf \
  docker.elastic.co/logstash/logstash:8.11.0
```

**logstash.conf:**
```ruby
input {
  beats {
    port => 5044
  }
}

filter {
  json {
    source => "message"
  }
  
  date {
    match => [ "timestamp", "ISO8601" ]
  }
  
  mutate {
    remove_field => [ "host", "agent" ]
  }
}

output {
  elasticsearch {
    hosts => ["elasticsearch:9200"]
    index => "service-department-%{+YYYY.MM.dd}"
  }
}
```

### Step 3: Install Filebeat

```bash
# Install Filebeat
wget https://artifacts.elastic.co/downloads/beats/filebeat/filebeat-8.11.0-linux-x86_64.tar.gz
tar -xzf filebeat-8.11.0-linux-x86_64.tar.gz
cd filebeat-8.11.0-linux-x86_64
```

**filebeat.yml:**
```yaml
filebeat.inputs:
- type: log
  enabled: true
  paths:
    - /var/log/service-department/*.log
  json.keys_under_root: true
  json.add_error_key: true

output.logstash:
  hosts: ["localhost:5044"]

processors:
  - add_host_metadata:
      when.not.contains.tags: forwarded
```

### Step 4: Install Kibana

```bash
# Using Docker
docker run -d \
  --name kibana \
  -p 5601:5601 \
  -e "ELASTICSEARCH_HOSTS=http://elasticsearch:9200" \
  docker.elastic.co/kibana/kibana:8.11.0
```

### Step 5: Configure Application

Update backend to write logs in ELK-compatible format:

```typescript
// Already using JSON format - no changes needed
// Ensure logs are written to files that Filebeat monitors
```

## AWS CloudWatch Setup

### Step 1: Install CloudWatch Agent

```bash
# Download agent
wget https://s3.amazonaws.com/amazoncloudwatch-agent/ubuntu/amd64/latest/amazon-cloudwatch-agent.deb
sudo dpkg -i amazon-cloudwatch-agent.deb
```

### Step 2: Configure Agent

**cloudwatch-config.json:**
```json
{
  "logs": {
    "logs_collected": {
      "files": {
        "collect_list": [
          {
            "file_path": "/var/log/service-department/*.log",
            "log_group_name": "/aws/service-department/backend",
            "log_stream_name": "{instance_id}",
            "timestamp_format": "%Y-%m-%dT%H:%M:%S.%fZ"
          }
        ]
      }
    }
  }
}
```

### Step 3: Start Agent

```bash
sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
  -a fetch-config \
  -m ec2 \
  -c file:cloudwatch-config.json \
  -s
```

### Step 4: View Logs

- Go to AWS Console → CloudWatch → Logs
- Select log group: `/aws/service-department/backend`
- View and search logs

## Datadog Setup

### Step 1: Install Datadog Agent

```bash
# Install agent
DD_API_KEY=your-api-key DD_SITE="datadoghq.com" bash -c "$(curl -L https://s3.amazonaws.com/dd-agent/scripts/install_script_agent7.sh)"
```

### Step 2: Configure Log Collection

**/etc/datadog-agent/datadog.yaml:**
```yaml
logs_enabled: true
logs_config:
  container_collect_all: true
```

**/etc/datadog-agent/conf.d/logs.d/conf.yaml:**
```yaml
logs:
  - type: file
    path: /var/log/service-department/*.log
    service: service-department-backend
    source: nodejs
    sourcecategory: application
```

### Step 3: Restart Agent

```bash
sudo systemctl restart datadog-agent
```

## Grafana Loki Setup

### Step 1: Install Loki

```bash
# Using Docker
docker run -d \
  --name loki \
  -p 3100:3100 \
  -v $(pwd)/loki-config.yaml:/etc/loki/local-config.yaml \
  grafana/loki:latest
```

**loki-config.yaml:**
```yaml
auth_enabled: false

server:
  http_listen_port: 3100

ingester:
  lifecycler:
    address: 127.0.0.1
    ring:
      kvstore:
        store: inmemory
      replication_factor: 1
    final_sleep: 0s
  chunk_idle_period: 5m
  chunk_retain_period: 30s

schema_config:
  configs:
    - from: 2020-10-24
      store: boltdb-shipper
      object_store: filesystem
      schema: v11
      index:
        prefix: index_
        period: 24h

storage_config:
  boltdb_shipper:
    active_index_directory: /loki/boltdb-shipper-active
    cache_location: /loki/boltdb-shipper-cache
    shared_store: filesystem
  filesystem:
    directory: /loki/chunks

limits_config:
  reject_old_samples: true
  reject_old_samples_max_age: 168h
```

### Step 2: Install Promtail

```bash
# Using Docker
docker run -d \
  --name promtail \
  -v $(pwd)/promtail-config.yaml:/etc/promtail/config.yml \
  -v /var/log:/var/log:ro \
  grafana/promtail:latest
```

**promtail-config.yaml:**
```yaml
server:
  http_listen_port: 9080
  grpc_listen_port: 0

positions:
  filename: /tmp/positions.yaml

clients:
  - url: http://loki:3100/loki/api/v1/push

scrape_configs:
  - job_name: service-department
    static_configs:
      - targets:
          - localhost
        labels:
          job: service-department
          __path__: /var/log/service-department/*.log
    pipeline_stages:
      - json:
          expressions:
            timestamp: timestamp
            level: level
            message: message
      - labels:
          level:
      - timestamp:
          source: timestamp
          format: RFC3339
```

### Step 3: Configure Grafana

1. Add Loki as data source in Grafana
2. URL: `http://loki:3100`
3. Create dashboards for log visualization

## Log Format Compatibility

All log aggregation systems work with JSON logs. Current format:

```json
{
  "timestamp": "2024-12-18T10:30:00.000Z",
  "level": "INFO",
  "message": "Request completed",
  "context": "APIService",
  "requestId": "req_1234567890_abc123",
  "method": "GET",
  "path": "/api/v1/customers",
  "statusCode": 200,
  "duration": 45
}
```

## Docker Compose Example (ELK)

```yaml
version: '3.8'

services:
  elasticsearch:
    image: docker.elastic.co/elasticsearch/elasticsearch:8.11.0
    environment:
      - discovery.type=single-node
      - xpack.security.enabled=false
    ports:
      - "9200:9200"
    volumes:
      - elasticsearch-data:/usr/share/elasticsearch/data

  logstash:
    image: docker.elastic.co/logstash/logstash:8.11.0
    volumes:
      - ./logstash.conf:/usr/share/logstash/pipeline/logstash.conf
      - /var/log/service-department:/var/log/service-department:ro
    depends_on:
      - elasticsearch

  kibana:
    image: docker.elastic.co/kibana/kibana:8.11.0
    ports:
      - "5601:5601"
    environment:
      - ELASTICSEARCH_HOSTS=http://elasticsearch:9200
    depends_on:
      - elasticsearch

  filebeat:
    image: docker.elastic.co/beats/filebeat:8.11.0
    volumes:
      - ./filebeat.yml:/usr/share/filebeat/filebeat.yml:ro
      - /var/log/service-department:/var/log/service-department:ro
    depends_on:
      - logstash

volumes:
  elasticsearch-data:
```

## Best Practices

### 1. Log Retention

Configure retention policies:
- **Development**: 7 days
- **Production**: 30-90 days
- **Compliance**: As required (may need longer)

### 2. Index Management

- Use daily indices for easier management
- Set up index lifecycle policies
- Archive old logs to cold storage

### 3. Security

- Encrypt logs in transit (TLS)
- Encrypt logs at rest
- Restrict access to log systems
- Audit log access

### 4. Performance

- Use log sampling for high-volume endpoints
- Filter logs at source when possible
- Use appropriate log levels
- Monitor log ingestion rates

### 5. Alerting

Set up alerts for:
- Error rate spikes
- Critical errors
- Performance degradation
- Log ingestion failures

## Monitoring and Alerting

### Example Alerts

**High Error Rate:**
```
level:ERROR AND statusCode:>=500
Count > 10 in 5 minutes
```

**Slow Requests:**
```
duration:>1000
Count > 5 in 1 minute
```

**Failed Authentication:**
```
message:"Authentication failed"
Count > 20 in 5 minutes
```

## Cost Considerations

### ELK Stack
- **Self-hosted**: Server costs only
- **Cloud**: ~$100-500/month for small deployments

### CloudWatch
- **Ingestion**: $0.50/GB
- **Storage**: $0.03/GB/month
- **Queries**: $0.005/GB scanned

### Datadog
- **Logs**: $0.10/GB ingested
- **Retention**: Included (15 days)
- **Extended retention**: Additional cost

## Troubleshooting

### Logs Not Appearing

1. Check file paths are correct
2. Verify file permissions
3. Check agent/collector status
4. Review agent logs

### High Resource Usage

1. Reduce log verbosity
2. Implement log sampling
3. Filter logs at source
4. Increase server resources

### Slow Queries

1. Add indexes
2. Optimize queries
3. Use time-based filters
4. Consider log sampling

## Production Checklist

- [ ] Log aggregation system chosen and installed
- [ ] Logs being collected from all sources
- [ ] Retention policies configured
- [ ] Security configured (encryption, access control)
- [ ] Alerts configured
- [ ] Dashboards created
- [ ] Team trained on log system
- [ ] Documentation updated
- [ ] Backup and disaster recovery planned

## Resources

- [ELK Stack Documentation](https://www.elastic.co/guide/index.html)
- [AWS CloudWatch Logs](https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/)
- [Datadog Log Management](https://docs.datadoghq.com/logs/)
- [Grafana Loki Documentation](https://grafana.com/docs/loki/latest/)

