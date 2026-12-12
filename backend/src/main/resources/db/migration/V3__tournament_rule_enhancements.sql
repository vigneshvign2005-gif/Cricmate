-- Add tournament NRR all-out rule toggle (V3)
ALTER TABLE tournaments
    ADD COLUMN all_out_full_overs_nrr BOOLEAN NOT NULL DEFAULT TRUE;

