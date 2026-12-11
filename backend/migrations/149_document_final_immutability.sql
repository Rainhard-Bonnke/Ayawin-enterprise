CREATE OR REPLACE FUNCTION erp_block_document_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status IN ('final','copy','void') THEN
    RAISE EXCEPTION 'Final and void documents are immutable';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS erp_documents_immutable_trigger ON erp_documents;
CREATE TRIGGER erp_documents_immutable_trigger
  BEFORE UPDATE OR DELETE ON erp_documents
  FOR EACH ROW EXECUTE FUNCTION erp_block_document_mutation();
