update feedback set resolved = true where resolved = false and id between 1 and 36;
select count(*) filter (where not resolved), count(*) from feedback;
