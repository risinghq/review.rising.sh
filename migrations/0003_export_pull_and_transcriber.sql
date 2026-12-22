-- Number of the open pull request that carries the chunk. It is cleared once
-- that pull request is merged or closed (settlePulls in src/export.ts).
ALTER TABLE chunks ADD COLUMN export_pull INTEGER;

-- The program and prompt that wrote the machine text, as `program@prompt-hash`.
-- Null for chunks transcribed before it was recorded.
ALTER TABLE chunks ADD COLUMN transcriber TEXT;

-- The review queue is gone. The reader and the export both walk a source in
-- page order.
DROP INDEX IF EXISTS chunks_queue;
CREATE INDEX chunks_by_page ON chunks (source, page);
