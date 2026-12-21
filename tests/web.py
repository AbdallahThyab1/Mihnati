"""Run on the web export built with loopback test configuration only."""
import sys, threading
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]).resolve()
shots=Path('docs/production/screenshots')
shots.mkdir(exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(root),**kwargs)
 def log_message(self,*args): pass
 def do_GET(self):
  if not Path(self.path).suffix:self.path='/index.html'
  super().do_GET()
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)
fixture=dict(id='fixture',name='TEST • ورشة الاختبار لخدمات الصيانة المنزلية والكهربائية',specialty='Electrical',city='Nablus',area='Test',latitude=32.22,longitude=35.26,review_count=0,rating=None,phone='',working_hours='09–17',gallery=[],slots=['10:00'],verified=False,publication='published',category_ids=['electric'],bookable=True)
identity=dict(id='test-user',email='local@example.invalid',role='authenticated',user_metadata={})
def intercept(route):
 u=route.request.url
 if u.startswith(url+'/'):return route.continue_()
 if u.startswith('http://127.0.0.1:54321/'):
  payload=[]
  if 'rpc/discover' in u and route.request.method=='POST':
   args=route.request.post_data_json
   if args['n']-args['s']<1:payload=[fixture]
  if '/craftsmen?' in u:payload=[fixture]
  if '/auth/v1/token?' in u:payload=dict(access_token='loopback-only',refresh_token='loopback-only',token_type='bearer',expires_in=3600,user=identity)
  if '/auth/v1/user' in u:payload=identity
  if '/bookings?' in u:payload=[dict(id='fixture',customer_id=identity['id'],craftsman_id='fixture',service_title='Electrical',craftsmen={'name':'TEST'},status='pending',booking_date='2030-01-01',booking_time='10:00',notes='TEST')]
  if '/reviews?' in u:payload=[dict(id='fixture',author_name='TEST',comment='Local fixture',rating=5,service='Electrical',moderation='approved')]
  if '/my_services?' in u:payload=[dict(id='fixture',title='TEST',last_service_date='2026-01-01',cost=120,notes='TEST',service_reminders=[dict(id='test',title='TEST',reminder_date='2030-01-01',is_completed=False)])]
  if '/profiles?' in u:payload=[dict(id=identity['id'],full_name='TEST · Local',role='professional')]
  if 'rpc/is_staff' in u:payload=True
  if 'rpc/listing_stats' in u:payload=[dict(listing_id='fixture',total=3,finished=2,pending=1)]
  if 'rpc/available_hours' in u:payload=[{'slot':'10:00'}]
  if '/functions/v1/mihnati-ai' in u:payload={'category':'electric'}
  if '/saved_craftsmen?' in u:payload=[dict(craftsmen=fixture,craftsman_id='fixture')]
  return route.fulfill(status=200,headers={'Access-Control-Allow-Origin':url,'Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS'},json=payload)
 return route.abort()
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
 for w,h in [(390,844),(768,1024),(1440,900)]:
  page=browser.new_page(viewport={'width':w,'height':h},color_scheme='dark' if w==768 else 'light')
  page.set_default_timeout(5000)
  errors=[]
  page.on('pageerror',lambda error:errors.append(str(error)[:150]))
  page.route('**/*',intercept)
  page.goto(url)
  page.get_by_text('شو بدّك تصلّح؟').first.wait_for()
  page.wait_for_timeout(800)
  page.screenshot(path=str(shots/f'{w}-home.png'))
  page.get_by_text('كل الفئات',exact=True).first.click()
  page.get_by_text('نجارة',exact=True).first.click()
  page.wait_for_url('**/map?**')
  assert 'carpentry' in page.url
  page.goto(url+'/map')
  page.locator('.leaflet-container').wait_for()
  page.get_by_text('لا نتائج هنا.',exact=False).first.wait_for()
  print(w,errors,page.locator('.leaflet-container').count(),page.evaluate("performance.getEntriesByType('paint').map(p=>[p.name,p.startTime])"))
  page.screenshot(path=str(shots/f'{w}.png'))
  assert not errors and page.locator('.leaflet-container').count()==1
  page.get_by_text('EN',exact=True).filter(visible=True).first.click()
  assert page.locator('.mihnati-map').get_attribute('data-mode')=='dark'
  page.get_by_role('button',name='Light mode').first.click()
  page.wait_for_selector('.mihnati-map[data-mode="light"]')
  page.reload()
  page.wait_for_selector('.mihnati-map[data-mode="light"]')
  if w==1440:
   page.locator('.city-label[title="Nablus"]').first.click()
   page.get_by_text(fixture['name'],exact=True).first.wait_for()
   page.get_by_text('Nablus',exact=True).first.click()
   page.get_by_text('Palestine',exact=True).first.click()
  page.get_by_text('Palestine',exact=True).filter(visible=True).first.click()
  page.get_by_text('Nablus',exact=True).filter(visible=True).first.click()
  if w<850:page.get_by_text('List',exact=True).filter(visible=True).first.click()
  page.get_by_text(fixture['name'],exact=True).first.wait_for()
  page.screenshot(path=str(shots/f'{w}-list.png'))
  page.get_by_text(fixture['name'],exact=True).filter(visible=True).first.click()
  if w>=850:page.get_by_text(fixture['name'],exact=True).last.click()
  page.get_by_text('Request booking',exact=True).first.wait_for()
  if w==390:page.screenshot(path=str(shots/'profile-test.png'))
  assert '/profile/fixture' in page.url
  page.reload()
  page.get_by_text('Request booking',exact=True).filter(visible=True).first.click()
  page.get_by_text('Sign in to continue',exact=True).wait_for()
  assert not errors,errors
  page.goto(url)
  page.get_by_role('button',name='Dark mode').first.click()
  page.wait_for_selector('.mihnati-map[data-mode="dark"]')
  page.get_by_text('Search',exact=True).filter(visible=True).first.click()
  page.get_by_text('Interpret with AI',exact=True).filter(visible=True).first.click()
  page.get_by_text('Sign in for AI',exact=True).first.wait_for()
  page.get_by_placeholder('Describe the problem').fill('plumber')
  page.get_by_text('Ordinary search',exact=True).filter(visible=True).first.click()
  page.locator('input[value="plumber"]:visible').first.wait_for()
  page.get_by_text('Account',exact=True).filter(visible=True).first.click()
  page.get_by_text('Sign in',exact=True).first.wait_for(timeout=5000)
  page.get_by_text('Register',exact=True).filter(visible=True).first.click()
  page.get_by_placeholder('Name',exact=True).wait_for()
  page.get_by_text('Saved',exact=True).filter(visible=True).first.click()
  page.get_by_text('Sign in to continue',exact=True).wait_for()
  assert not errors,errors
  if w!=768:
   page.goto(url+'/account')
   page.get_by_placeholder('Email',exact=True).fill(identity['email'])
   page.get_by_placeholder('Password',exact=True).fill('local-fixture')
   page.get_by_text('Sign in',exact=True).first.click()
   page.get_by_text('Sign out',exact=True).wait_for()
   for path in ['','account','dashboard','join','bookings','booking/fixture','bookings/fixture','reviews','reviews/fixture','services','services/fixture','inbox','pro','admin','support','assistant','saved','search','profile/fixture']:
    page.goto(url+'/'+path)
    page.wait_for_function("document.body.innerText.trim().length>8")
    page.wait_for_timeout(560)
    assert not errors,(path,errors)
    assert 'Sign in to continue' not in page.locator('body').inner_text(),path
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),path
    page.screenshot(path=f'.expo/visual/{w}-{path.replace("/","-") or "home"}.png')
    if path=='booking/fixture':
     page.get_by_placeholder('Date YYYY-MM-DD').fill('2030-01-01')
     page.get_by_text('10:00',exact=True).click()
    if path=='assistant':
     page.get_by_text('I consent to sharing the request and attachment',exact=True).click()
     if w==390:
      page.get_by_text('Record up to 20s',exact=True).click()
      page.get_by_text('Cancel recording',exact=True).click()
      page.get_by_text('Record up to 20s',exact=True).click()
      page.get_by_text('Stop & attach').wait_for()
      page.wait_for_timeout(1400)
      page.get_by_text('Stop & attach').click()
      page.get_by_text('Play recording').click()
      page.get_by_text('Pause ·').wait_for()
      page.get_by_text('Remove attachment').click()
      with page.expect_file_chooser() as chooser:
       page.get_by_text('Choose JPEG up to 2 MB',exact=True).click()
      chooser.value.set_files('assets/experience/electric.jpg')
      page.get_by_text('Remove attachment').click()
     page.get_by_placeholder('Describe the problem').fill('Electrical')
     page.get_by_text('Send for analysis',exact=True).click()
     page.get_by_text('Show on map',exact=True).wait_for()
   print(w,'19 fixture routes rendered')
  page.close()
 browser.close()
server.shutdown()
