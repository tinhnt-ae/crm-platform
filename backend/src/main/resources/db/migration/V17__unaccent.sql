-- Lets the customer search ignore accents: "nguyen" finds "Nguyễn". A trusted extension, so the
-- database owner can create it without being a superuser.
CREATE EXTENSION IF NOT EXISTS unaccent;
