CREATE INDEX sources_by_course ON sources (course, position, id);
CREATE INDEX chunks_pending ON chunks (source) WHERE status != 'checked' OR proposal IS NOT NULL;
