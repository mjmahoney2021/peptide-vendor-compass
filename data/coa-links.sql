-- Shop certificate links read from each product page on 7 Dec 2026.
-- A link is the page the shop publishes. It is not a verified lab result.
-- Paste this in the Lovable SQL editor.

begin;

alter table public.prices add column if not exists coa_url text;

alter table public.prices drop constraint if exists prices_coa_url_chk;
alter table public.prices
  add constraint prices_coa_url_chk
  check (coa_url is null or (coa_url ~ '^https://' and char_length(coa_url) <= 2000));

grant select (coa_url) on table public.prices to anon, authenticated;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/223529_FMVZ7TJS3HP6'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'kailab'
  and product.slug = 'retatrutide'
  and price.size = '5mg'
  and price.affiliate_url = 'https://kailab.com.co/tienda/retatrutida'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/223529_FMVZ7TJS3HP6'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'kailab'
  and product.slug = 'retatrutide'
  and price.size = '10mg'
  and price.affiliate_url = 'https://kailab.com.co/tienda/retatrutida'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/240092-GHKCu_H68AV43JUKFV'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'kailab'
  and product.slug = 'ghk-cu'
  and price.size = '100mg'
  and price.affiliate_url = 'https://kailab.com.co/tienda/ghk-cu'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/240963-KLOW_KPVBPC157TB500GHKCu_G145HBMVD2QV'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'kailab'
  and product.slug = 'klow'
  and price.size = '80mg'
  and price.affiliate_url = 'https://kailab.com.co/tienda/klow'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/233444-BPC157_TB4_GHKCU_GLOW_WHIEHCPYNQPH'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'kailab'
  and product.slug = 'glow'
  and price.size = '70mg'
  and price.affiliate_url = 'https://kailab.com.co/tienda/glow'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/157660_DFP6P4CVLZGN'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'kailab'
  and product.slug = 'tesamorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://kailab.com.co/tienda/tesamorelina'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/207525-bpc_157_FKVNSJ3XCMAC'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'kailab'
  and product.slug = 'bpc-157'
  and price.size = '10mg'
  and price.affiliate_url = 'https://kailab.com.co/tienda/bpc-157'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/223349-pt_141_8U6JNA3XVE27'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'kailab'
  and product.slug = 'pt-141'
  and price.size = '10mg'
  and price.affiliate_url = 'https://kailab.com.co/tienda/pt-141'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/209548_MXHP4MZS9QG7'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'kailab'
  and product.slug = 'dsip'
  and price.size = '10mg'
  and price.affiliate_url = 'https://kailab.com.co/tienda/dsip'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/240095-TB500_AHHCJ5K4CRVQ'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'kailab'
  and product.slug = 'tb-500'
  and price.size = '10mg'
  and price.affiliate_url = 'https://kailab.com.co/tienda/tb-500'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/89876-Selank_A8CEML7WBW6E'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'kailab'
  and product.slug = 'selank'
  and price.size = '10mg'
  and price.affiliate_url = 'https://kailab.com.co/tienda/selank'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://kailab.com.co/calidad'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'kailab'
  and product.slug = 'semax'
  and price.size = '10mg'
  and price.affiliate_url = 'https://kailab.com.co/tienda/semax'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://kailab.com.co/calidad'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'kailab'
  and product.slug = 'epithalon'
  and price.size = '50mg'
  and price.affiliate_url = 'https://kailab.com.co/tienda/epithalon'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-260704-CAGRI10'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'cagrilintide'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/cagri-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coas'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'aod-9604'
  and price.size = '5mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/aod9604-5mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-260918-BPC10'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'bpc-157'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/bpc157-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-260721-TB500'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'tb-500'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/tb500-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-261003-WOLV'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'wolverine'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/wolverine-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-260924-CJCND10'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'cjc-1295'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/cjc1295-nodac-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-260522-IPA10'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'ipamorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/ipamorelin-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-261007-TESA'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'tesamorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/tesa-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coas'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'sermorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/sermorelin-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-261007-KPV10'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'kpv'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/kpv-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-261007-TA1'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'ta-1'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/ta1-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coas'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'll-37'
  and price.size = '5mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/ll37-5mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-260819-GHK50'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'ghk-cu'
  and price.size = '50mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/ghkcu-50mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coas'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'glutathione'
  and price.size = '600mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/glutathione-600mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-260609-NAD500'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'nad'
  and price.size = '500mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/nad-500mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-260728-SS31X10'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'ss-31'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/ss31-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coas'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'mots-c'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/motsc-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-260721-EPI10'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'epithalon'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/epithalon-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coas'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'klow'
  and price.size = '80mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/kglow-80mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coas'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'pinealon'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/pinealon-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-261007-PT141'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'pt-141'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/pt141-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-261007-SELANK10'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'selank'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/selank-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-261007-SEMAX10'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'semax'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/semax-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-260721-DSIP10'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'dsip'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/dsip-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://veropeptides.co/coa/VP-260721-KISS10'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'vero-peptides'
  and product.slug = 'kisspeptin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://veropeptides.co/tienda/kisspeptin-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptibox.co/calidad'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptibox'
  and product.slug = 'retatrutide'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptibox.co/peptidos/retatrutida'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptibox.co/calidad'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptibox'
  and product.slug = 'retatrutide'
  and price.size = '15mg'
  and price.affiliate_url = 'https://peptibox.co/peptidos/retatrutida'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptibox.co/calidad'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptibox'
  and product.slug = 'retatrutide'
  and price.size = '20mg'
  and price.affiliate_url = 'https://peptibox.co/peptidos/retatrutida'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptibox.co/calidad'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptibox'
  and product.slug = 'retatrutide'
  and price.size = '30mg'
  and price.affiliate_url = 'https://peptibox.co/peptidos/retatrutida'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptibox.co/calidad'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptibox'
  and product.slug = 'tirzepatide'
  and price.size = '15mg'
  and price.affiliate_url = 'https://peptibox.co/peptidos/tirzepatida'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptibox.co/calidad'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptibox'
  and product.slug = 'tirzepatide'
  and price.size = '20mg'
  and price.affiliate_url = 'https://peptibox.co/peptidos/tirzepatida'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptibox.co/calidad'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptibox'
  and product.slug = 'mots-c'
  and price.size = '20mg'
  and price.affiliate_url = 'https://peptibox.co/peptidos/mots-c'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptibox.co/calidad'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptibox'
  and product.slug = 'bpc-157'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptibox.co/peptidos/bpc-157'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptibox.co/calidad'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptibox'
  and product.slug = 'ghk-cu'
  and price.size = '50mg'
  and price.affiliate_url = 'https://peptibox.co/peptidos/ghk-cu'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://biopeptideslab.co/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'biopeptides-lab'
  and product.slug = 'tirzepatide'
  and price.size = '60mg'
  and price.affiliate_url = 'https://biopeptideslab.co/catalogo/tirzepatide-60-mg/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://biopeptideslab.co/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'biopeptides-lab'
  and product.slug = 'tesamorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://biopeptideslab.co/catalogo/tesamorelin-10-mg/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://biopeptideslab.co/coa/bpc-157-10-mg-lote-68bpc.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'biopeptides-lab'
  and product.slug = 'bpc-157'
  and price.size = '20mg'
  and price.affiliate_url = 'https://biopeptideslab.co/catalogo/bpc-157-20-mg/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://biopeptideslab.co/coa/ghk-cu-100-mg-lote-64ghk.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'biopeptides-lab'
  and product.slug = 'ghk-cu'
  and price.size = '100mg'
  and price.affiliate_url = 'https://biopeptideslab.co/catalogo/ghk-cu-100-mg/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://biopeptideslab.co/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'biopeptides-lab'
  and product.slug = 'nad'
  and price.size = '1000mg'
  and price.affiliate_url = 'https://biopeptideslab.co/catalogo/nad-1000-mg/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://biopeptideslab.co/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'biopeptides-lab'
  and product.slug = 'glow'
  and price.size = '70mg'
  and price.affiliate_url = 'https://biopeptideslab.co/catalogo/glow-70-mg/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://biopeptideslab.co/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'biopeptides-lab'
  and product.slug = 'pt-141'
  and price.size = '10mg'
  and price.affiliate_url = 'https://biopeptideslab.co/catalogo/pt-141/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://biopeptideslab.co/coa/retatrutide-10-mg-lote-62bo.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'biopeptides-lab'
  and product.slug = 'retatrutide'
  and price.size = '10mg'
  and price.affiliate_url = 'https://biopeptideslab.co/catalogo/retatrutide-10-mg/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/196444-retatrutide_10mg_3E7CB4QY5BE9'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'retatrutide'
  and price.size = '10mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/retatrutida'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/96437-Blind_GLP1_TJ4UXA2EI7ZP'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'tirzepatide'
  and price.size = '10mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/tirzepatida'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/96437-Blind_GLP1_TJ4UXA2EI7ZP'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'tirzepatide'
  and price.size = '20mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/tirzepatida'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/96437-Blind_GLP1_TJ4UXA2EI7ZP'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'tirzepatide'
  and price.size = '30mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/tirzepatida'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/167035_FYK9NAAZIK5J'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'ghk-cu'
  and price.size = '50mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/ghk-cu'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/167035_FYK9NAAZIK5J'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'ghk-cu'
  and price.size = '100mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/ghk-cu'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/106463-tesamorelin_10mg_GZNUDSZ8R6W9'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'tesamorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/tesamorelin-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/103426-ip10_ipamorelin_10mg_HIGCI4UFYEJH'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'ipamorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/ipamorelin-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/133595_34CYYTFEA658'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'glow'
  and price.size = '70mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/glow-70-mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/124794_XEIZRQDQAS4F'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'klow'
  and price.size = '80mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/klow-80-mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/168855_R5B9UEHGJSZZ'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'bpc-157'
  and price.size = '10mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/bpc-157-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/96438-TB500_XG145IACQAL3'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'tb-500'
  and price.size = '10mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/tb-500-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/133830_714XQ83IKUZQ'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'kpv'
  and price.size = '10mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/kpv-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/202501-cjc_no_dac_10mg_XYRK8TDL2LEU'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'cjc-1295'
  and price.size = '10mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/cjc-1295-sin-dac-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/122332-mots_c_10mg_TVNB7VTPNAWC'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'mots-c'
  and price.size = '10mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/mots-c'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/196905-NAD_500mg_Black_cap_8U63K8DQ244Z'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'nad'
  and price.size = '500mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/nad-500mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/96923-report_S1ETWL1CSY98'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'epithalon'
  and price.size = '10mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/epithalon-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/133836_MA6EIA81YJDE'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'novapep'
  and product.slug = 'pt-141'
  and price.size = '10mg'
  and price.affiliate_url = 'https://novapepcolombia.com/peptidos/pt-141-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://bellabio.co/wp-content/uploads/2026/08/COA_Tesamorelin_10mg.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'bellabio'
  and product.slug = 'tesamorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://bellabio.co/en/product/tesamorelin-10mg/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://bellabio.co/wp-content/uploads/2026/08/COA_Ipamorelin_10mg_corrected.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'bellabio'
  and product.slug = 'ipamorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://bellabio.co/en/product/ipamorelin-10mg/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://bellabio.co/wp-content/uploads/2026/08/COA_GHK-Cu_100mg.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'bellabio'
  and product.slug = 'ghk-cu'
  and price.size = '100mg'
  and price.affiliate_url = 'https://bellabio.co/en/product/ghk-cu-100mg/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://lorphionlabs.com/lab-results'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'lorphion-labs'
  and product.slug = 'retatrutide'
  and price.size = '10mg'
  and price.affiliate_url = 'https://lorphionlabs.com/product/retatrutide/10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://lorphionlabs.com/lab-results'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'lorphion-labs'
  and product.slug = 'bpc-157'
  and price.size = '10mg'
  and price.affiliate_url = 'https://lorphionlabs.com/product/bpc-157/10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://lorphionlabs.com/lab-results'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'lorphion-labs'
  and product.slug = 'tesamorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://lorphionlabs.com/product/tesamorelin/10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://lorphionlabs.com/lab-results'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'lorphion-labs'
  and product.slug = 'mots-c'
  and price.size = '40mg'
  and price.affiliate_url = 'https://lorphionlabs.com/product/mots-c/40mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://lorphionlabs.com/lab-results'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'lorphion-labs'
  and product.slug = 'ghk-cu'
  and price.size = '50mg'
  and price.affiliate_url = 'https://lorphionlabs.com/product/ghk-cu-copper-peptide/50mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://lorphionlabs.com/lab-results'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'lorphion-labs'
  and product.slug = 'tirzepatide'
  and price.size = '10mg'
  and price.affiliate_url = 'https://lorphionlabs.com/product/tirzepatide/10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://lorphionlabs.com/lab-results'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'lorphion-labs'
  and product.slug = 'semaglutide'
  and price.size = '10mg'
  and price.affiliate_url = 'https://lorphionlabs.com/product/semaglutide/10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://lorphionlabs.com/lab-results'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'lorphion-labs'
  and product.slug = 'ipamorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://lorphionlabs.com/product/ipamorelin/10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://lorphionlabs.com/lab-results'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'lorphion-labs'
  and product.slug = 'epithalon'
  and price.size = '10mg'
  and price.affiliate_url = 'https://lorphionlabs.com/product/epithalon/10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://lorphionlabs.com/lab-results'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'lorphion-labs'
  and product.slug = 'semax'
  and price.size = '10mg'
  and price.affiliate_url = 'https://lorphionlabs.com/product/semax/10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://lorphionlabs.com/lab-results'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'lorphion-labs'
  and product.slug = 'selank'
  and price.size = '10mg'
  and price.affiliate_url = 'https://lorphionlabs.com/product/selank/10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://lorphionlabs.com/lab-results'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'lorphion-labs'
  and product.slug = 'pt-141'
  and price.size = '10mg'
  and price.affiliate_url = 'https://lorphionlabs.com/product/pt-141-bremelanotide/10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://lorphionlabs.com/lab-results'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'lorphion-labs'
  and product.slug = 'nad'
  and price.size = '500mg'
  and price.affiliate_url = 'https://lorphionlabs.com/product/nad-5ml/500mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/215484_V15DZNDZDHFH'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'retatrutide'
  and price.size = '5mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/retatrutide'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/215484_V15DZNDZDHFH'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'retatrutide'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/retatrutide'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/215484_V15DZNDZDHFH'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'retatrutide'
  and price.size = '15mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/retatrutide'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/215484_V15DZNDZDHFH'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'retatrutide'
  and price.size = '20mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/retatrutide'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/215484_V15DZNDZDHFH'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'retatrutide'
  and price.size = '30mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/retatrutide'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/215484_V15DZNDZDHFH'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'retatrutide'
  and price.size = '40mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/retatrutide'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/215484_V15DZNDZDHFH'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'retatrutide'
  and price.size = '50mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/retatrutide'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/215484_V15DZNDZDHFH'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'retatrutide'
  and price.size = '60mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/retatrutide'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/216613_TQE1GAPRXV6T'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'selank'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/selank'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/230361_I34LZ5MHCBYV'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'ghk-cu'
  and price.size = '50mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/ghk-cu'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/216611_3QFBLGMLBTTN'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'ghk-cu'
  and price.size = '100mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/ghk-cu'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/216617_KVRP3JAQDZA4'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'glow'
  and price.size = '70mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/bc10-tb10-ghk50-glow'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/216618_HVRSCMYEQVUL'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'klow'
  and price.size = '80mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/bp10-tb10-ghk50-kpv10'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/215492_A9AXGRFERXKE'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'tirzepatide'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/tirzepatide'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa?buscar=Tirzepatide+10+mg'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'tirzepatide'
  and price.size = '20mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/tirzepatide'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/215500_RH9H88JEP9K5'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'tirzepatide'
  and price.size = '30mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/tirzepatide'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa?buscar=Tirzepatide+10+mg'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'tirzepatide'
  and price.size = '40mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/tirzepatide'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa?buscar=Tirzepatide+10+mg'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'tirzepatide'
  and price.size = '50mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/tirzepatide'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/215508_41GPTNUBTC2F'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'tirzepatide'
  and price.size = '60mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/tirzepatide'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/216614_F9NSFTCYIEPX'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'bpc-157'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/bpc-157'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'tb-500'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/tb500-thymosin-b4-acetate'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/216612_1AW7B2N2J3UT'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'semax'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/semax'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'cagrilintide'
  and price.size = '5mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/cagrilintide'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'cagrilintide'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/cagrilintide'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'ta-1'
  and price.size = '5mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/thymosin-alpha-1'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'dsip'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/dsip'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'dsip'
  and price.size = '15mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/dsip'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'kpv'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/kpv'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'pt-141'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/pt-141'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'tesamorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/tesamorelin-tesmorelin'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'tesamorelin'
  and price.size = '20mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/tesamorelin-tesmorelin'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/216619_U1MRVZB7AM9S'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'epithalon'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/epitalon'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa?buscar=Epitalon+10+mg'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'epithalon'
  and price.size = '50mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/epitalon'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/informes-coa/freedom-2607020028-wolverine-20mg.png'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'wolverine'
  and price.size = '20mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/wolverine-stack'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'mots-c'
  and price.size = '40mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/mots-c'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'ss-31'
  and price.size = '50mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/ss-31'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'glutathione'
  and price.size = '750mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/glutathione'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'glutathione'
  and price.size = '1500mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/glutathione'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://verify.janoshik.com/tests/230355_DEHKQUX5ZT27'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'nad'
  and price.size = '500mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/nad'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa?buscar=NAD%2B+500+mg'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'nad'
  and price.size = '1000mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/nad'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'ipamorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/ipamorelin'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'igf-1-lr3'
  and price.size = '1mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/igf-1lr3'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'aod-9604'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/aod9604'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'll-37'
  and price.size = '5mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/ll37'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'pinealon'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/pinealon'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'sermorelin'
  and price.size = '5mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/sermorelin-acetate'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'sermorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/sermorelin-acetate'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://peptidoscolombia.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'peptidos-colombia'
  and product.slug = 'kisspeptin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://peptidoscolombia.com/producto/kisspeptin-10'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'nad'
  and price.size = '750mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/nad-750-mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'aod-9604'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/aod-9604-10-mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'cagrilintide'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/glp-c-cagrilintida-10-mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'cagrilintide'
  and price.size = '5mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/glp-c-cagrilintida-5-mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'tirzepatide'
  and price.size = '40mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/glp-1-t-tirzepatida-40-mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'ta-1'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/thymosin-alpha-1-10mg-lyophilized'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'kpv'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/kpv-10mg-lyophilized'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'retatrutide'
  and price.size = '30mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/glp-1-r-30mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'aod-9604'
  and price.size = '5mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/aod-9604-5mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'sermorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/sermorelin-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'cjc-1295'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/cjc-1295-no-dac-10mg-activated-2mg-ml-5ml'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'ss-31'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/ss-31-10mg-lyophilized'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'tirzepatide'
  and price.size = '20mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/glp-1-t-20mg-lyophilized'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'retatrutide'
  and price.size = '20mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/glp-1-r-20mg-lyophilized'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'retatrutide'
  and price.size = '50mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/glp-1-r-50mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'dsip'
  and price.size = '5mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/dsip-5mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'ghk-cu'
  and price.size = '100mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/ghk-cu-100mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'epithalon'
  and price.size = '50mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/epithalon-50mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'kisspeptin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/kisspeptin-10mg-lyophilized'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'semax'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/semax-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'retatrutide'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/glp-1-r-10mg-lyophilized'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'semax'
  and price.size = '30mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/semax-30mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'selank'
  and price.size = '5mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/selank-5mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'mots-c'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/mots-c-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'nad'
  and price.size = '500mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/nad-500mg-lyophilized'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'semaglutide'
  and price.size = '20mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/sema-glp-1-20mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'pt-141'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/pt-141-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'tirzepatide'
  and price.size = '60mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/tirz-glp-2-60mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'ipamorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/ipamorelin-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'tesamorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/tesamorelin-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'igf-1-lr3'
  and price.size = '1mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/igf-1-lr3-1mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'nad'
  and price.size = '1000mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/nad-1000mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'bpc-157'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/bpc-157-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'tb-500'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/thymosin-beta-4-tb500-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'tirzepatide'
  and price.size = '30mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/tirz-glp-2-30mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'tirzepatide'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/tirz-glp-2-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://alphabiologixcolombia.com/pages/quality-coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'alpha-biologix'
  and product.slug = 'semaglutide'
  and price.size = '10mg'
  and price.affiliate_url = 'https://alphabiologixcolombia.com/products/sema-glp-1-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://latampeptidos.com/assets/coas/tirzepatide.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'latam-peptidos'
  and product.slug = 'tirzepatide'
  and price.size = '20mg'
  and price.affiliate_url = 'https://latampeptidos.com/producto/tirzepatide-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://latampeptidos.com/assets/coas/mots-c.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'latam-peptidos'
  and product.slug = 'mots-c'
  and price.size = '20mg'
  and price.affiliate_url = 'https://latampeptidos.com/producto/mots-c-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://latampeptidos.com/assets/coas/retatrutida.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'latam-peptidos'
  and product.slug = 'retatrutide'
  and price.size = '10mg'
  and price.affiliate_url = 'https://latampeptidos.com/producto/retatrutide-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://latampeptidos.com/assets/coas/tesamorelin.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'latam-peptidos'
  and product.slug = 'tesamorelin'
  and price.size = '20mg'
  and price.affiliate_url = 'https://latampeptidos.com/producto/tesamorelin-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://latampeptidos.com/assets/coas/tb-500.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'latam-peptidos'
  and product.slug = 'tb-500'
  and price.size = '10mg'
  and price.affiliate_url = 'https://latampeptidos.com/producto/tb-500'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://latampeptidos.com/assets/coas/bpc-157.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'latam-peptidos'
  and product.slug = 'bpc-157'
  and price.size = '10mg'
  and price.affiliate_url = 'https://latampeptidos.com/producto/bpc-157'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://latampeptidos.com/assets/coas/klow.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'latam-peptidos'
  and product.slug = 'klow'
  and price.size = '80mg'
  and price.affiliate_url = 'https://latampeptidos.com/producto/klow-80mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://latampeptidos.com/assets/coas/bpc-157-tb-500.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'latam-peptidos'
  and product.slug = 'wolverine'
  and price.size = '20mg'
  and price.affiliate_url = 'https://latampeptidos.com/producto/wolverine-stack-20mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://latampeptidos.com/assets/coas/ghk-cu.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'latam-peptidos'
  and product.slug = 'ghk-cu'
  and price.size = '50mg'
  and price.affiliate_url = 'https://latampeptidos.com/producto/ghk-cu-50mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://latampeptidos.com/assets/coas/epithalon.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'latam-peptidos'
  and product.slug = 'epithalon'
  and price.size = '50mg'
  and price.affiliate_url = 'https://latampeptidos.com/producto/epithalon-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://latampeptidos.com/assets/coas/ss-31.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'latam-peptidos'
  and product.slug = 'ss-31'
  and price.size = '10mg'
  and price.affiliate_url = 'https://latampeptidos.com/producto/ss-31-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://latampeptidos.com/assets/coas/semax.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'latam-peptidos'
  and product.slug = 'semax'
  and price.size = '10mg'
  and price.affiliate_url = 'https://latampeptidos.com/producto/semax-10mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://latampeptidos.com/assets/coas/nad.pdf'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'latam-peptidos'
  and product.slug = 'nad'
  and price.size = '1000mg'
  and price.affiliate_url = 'https://latampeptidos.com/producto/nad-1000mg'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://resetclinicals.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'reset-labs'
  and product.slug = 'tesamorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://resetclinicals.com/product/tesamorelin/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://resetclinicals.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'reset-labs'
  and product.slug = 'glow'
  and price.size = '70mg'
  and price.affiliate_url = 'https://resetclinicals.com/product/glow/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://resetclinicals.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'reset-labs'
  and product.slug = 'klow'
  and price.size = '80mg'
  and price.affiliate_url = 'https://resetclinicals.com/product/klow/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://resetclinicals.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'reset-labs'
  and product.slug = 'mots-c'
  and price.size = '10mg'
  and price.affiliate_url = 'https://resetclinicals.com/product/mots-c/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://resetclinicals.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'reset-labs'
  and product.slug = 'ghk-cu'
  and price.size = '100mg'
  and price.affiliate_url = 'https://resetclinicals.com/product/ghk-cu/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://resetclinicals.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'reset-labs'
  and product.slug = 'aod-9604'
  and price.size = '5mg'
  and price.affiliate_url = 'https://resetclinicals.com/product/aod-9604/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://resetclinicals.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'reset-labs'
  and product.slug = 'ipamorelin'
  and price.size = '10mg'
  and price.affiliate_url = 'https://resetclinicals.com/product/ipamorelin/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://resetclinicals.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'reset-labs'
  and product.slug = 'epithalon'
  and price.size = '10mg'
  and price.affiliate_url = 'https://resetclinicals.com/product/epithalon/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://resetclinicals.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'reset-labs'
  and product.slug = 'semax'
  and price.size = '10mg'
  and price.affiliate_url = 'https://resetclinicals.com/product/semax/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://resetclinicals.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'reset-labs'
  and product.slug = 'selank'
  and price.size = '10mg'
  and price.affiliate_url = 'https://resetclinicals.com/product/selank/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://resetclinicals.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'reset-labs'
  and product.slug = 'pt-141'
  and price.size = '10mg'
  and price.affiliate_url = 'https://resetclinicals.com/product/pt-141/'
  and price.coa_url is null;

update public.prices as price
set coa_url = 'https://resetclinicals.com/coa'
from public.products as product, public.vendors as vendor
where price.product_id = product.id
  and price.vendor_id = vendor.id
  and vendor.slug = 'reset-labs'
  and product.slug = 'dsip'
  and price.size = '10mg'
  and price.affiliate_url = 'https://resetclinicals.com/product/dsip/'
  and price.coa_url is null;

commit;
