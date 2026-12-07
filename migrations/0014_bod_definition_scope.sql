ALTER TABLE bod_definition_versions ADD COLUMN source_kind TEXT NOT NULL DEFAULT 'standard' CHECK(source_kind IN('standard','user','organization'));
