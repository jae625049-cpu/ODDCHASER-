#!/usr/bin/env node
const [rawShards = '', reuseRunId = '', rawCount = '12', rawAssembleOnly = 'false'] = process.argv.slice(2);
const assembleOnly = rawAssembleOnly === 'true';
const count = Number(rawCount);
if (!Number.isInteger(count) || count < 1) throw new Error(`Invalid shard count: ${rawCount}`);
const values = rawShards.split(',').map(value => value.trim()).filter(Boolean);
if (!values.length) throw new Error('No shards selected. Use a comma-separated list such as 0,1,2 or 3,7.');
const shards = values.map(value => {
  if (!/^\d+$/.test(value)) throw new Error(`Invalid shard value "${value}". Only integer indexes are allowed.`);
  const index = Number(value);
  if (index < 0 || index >= count) throw new Error(`Shard ${index} is outside the allowed range 0-${count - 1}.`);
  return index;
});
if (new Set(shards).size !== shards.length) throw new Error(`Duplicate shard indexes are not allowed: ${rawShards}`);
if (assembleOnly && !reuseRunId) throw new Error('assemble_only requires reuse_run_id pointing to a previous run that uploaded the validated shard-pool artifact.');
if (!assembleOnly && shards.length !== count && !reuseRunId) throw new Error(`Partial rendering selected (${shards.join(',')}) without reuse_run_id. Refusing to render a partial episode that cannot be assembled.`);
if (reuseRunId && !/^\d+$/.test(reuseRunId)) throw new Error(`reuse_run_id must be a numeric GitHub Actions run ID, received "${reuseRunId}".`);
console.log(`Shard selection valid: [${shards.join(', ')}] of ${count}; reuse run: ${reuseRunId || 'none'}; assemble-only: ${assembleOnly}.`);
