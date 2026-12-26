select 'fb', json_agg(json_build_object('id',id,'at',created_at::date,'kind',kind,'msg',message,'email',email,'page',page,'resolved',resolved) order by id) from feedback;
select 'reviews', json_agg(json_build_object('id',id,'at',created_at::date,'rating',rating,'body',body,'status',status)) from reviews;
