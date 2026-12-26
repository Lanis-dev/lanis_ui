import assert from 'node:assert/strict';
import { build } from 'esbuild';
import puppeteer from 'puppeteer-core';

// Exercise the real component with only its application services stubbed.
const mocks = {
  '../../contexts/AuthContext': 'export const useAuth = () => ({ login: async credentials => { window.loginRequests.push(credentials); return false; } });',
  '../../contexts/ThemeContext': 'export const useTheme = () => ({ isDark:false, isOled:false, themeMode:"light", setThemeMode(){} });',
  '../../utils/accountDataWrites': 'export const hasAccountDataDeletionMarker = () => false;',
  '../../services/api': 'export const API_BASE_URL = "https://api.test"; export const schoolListAPI = {getAllSchools: async () => ({districts:[{schools:[{id:"4321",name:"Example",location:"Town"}]}]})};',
  '../seo/SEO': 'export default () => null;',
  '../AppIcon': 'export default () => null;',
  'react-router-dom': 'import React from "react"; export const Link = ({to, children, ...props}) => React.createElement("a", {...props, href:to}, children);',
};
const bundle = await build({
  stdin: { contents: `import React from 'react'; import {createRoot} from 'react-dom/client'; import LoginForm from './src/components/auth/LoginForm'; window.loginRequests=[]; createRoot(document.getElementById('root')).render(React.createElement(LoginForm, location.pathname === "/login" ? {} : {fixedSchool:{id:'1234',name:'Test school',location:'Test'}}));`, resolveDir: process.cwd(), loader:'tsx' },
  bundle:true, write:false, format:'iife', define:{'process.env.NODE_ENV':'"production"','import.meta.env.SSR':'false'},
  plugins:[{name:'services',setup(builder){
    builder.onResolve({filter:/.*/}, args => Object.hasOwn(mocks,args.path) ? {path:args.path,namespace:'mock'} : undefined);
    builder.onLoad({filter:/.*/,namespace:'mock'}, args => ({contents:mocks[args.path],loader:'js',resolveDir:process.cwd()}));
  }}],
});
const browser = await puppeteer.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',headless:true,args:['--no-sandbox']});
try {
  for (const route of ['login','school']) {
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on('request', request => request.respond({status:200,contentType:'text/html',body:'<div id="root"></div>'}));
    await page.goto('https://login-form.test/' + route);
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    await page.waitForSelector('#password');
    assert.equal(await page.$eval('form', form => form.autocomplete), 'on');
    for (const [id, hint] of [['username','username'],['password','current-password']]) {
      const field = await page.$eval('#' + id, el => [
        el.name, el.autocomplete, el.getAttribute('autocapitalize'), el.getAttribute('autocorrect'),
        el.spellcheck, el.required, el.labels.length,
      ]);
      assert.deepEqual(field, [id, hint, 'none', 'off', false, true, 1]);
    }
    assert.equal(await page.$eval('#password', el => el.type), 'password');
    if (route === 'login') {
      assert.equal(await page.$eval('#school_search', el => el.autocomplete), 'off');
      await page.type('#school_search', 'Example');
      await page.waitForSelector('#school_search + div .cursor-pointer');
      await page.click('#school_search + div .cursor-pointer');
    }
    await page.type('#username','typed.user');
    await page.type('#password','old-password');
    // Android autofill can replace the DOM value without a React change event.
    await page.evaluate(() => {
      document.getElementById('username').value='autofilled.user';
      document.getElementById('password').value='new-Password+&"\\123';
    });
    // Revealing the password rerenders the component; it must preserve autofill.
    await page.click('button[aria-label="Passwort anzeigen"]');
    assert.equal(await page.$eval('#password', el=>el.value),'new-Password+&"\\123');
    assert.equal(await page.$eval('#password', el => el.autocomplete), 'current-password');
    await page.focus('#password');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.loginRequests.length===1);
    assert.deepEqual(await page.evaluate(() => window.loginRequests[0]),{school_id:route === 'login' ? '4321' : '1234',username:'autofilled.user',password:'new-Password+&"\\123'});
    await page.waitForFunction(() => !document.getElementById('password').disabled);
    // A retry must use the replacement, preserving leading/trailing spaces exactly.
    await page.evaluate(() => {
      document.getElementById('password').value=' replacement password ';
      document.querySelector('form').requestSubmit();
    });
    await page.waitForFunction(() => window.loginRequests.length===2);
    assert.equal(await page.evaluate(() => window.loginRequests[1].password),' replacement password ');
    if (route === 'login') {
      // A manager that ignores autocomplete=off must not silently change schools.
      await page.evaluate(() => {
        document.querySelector('#school_search').value = 'Different school';
        document.querySelector('form').requestSubmit();
      });
      await page.waitForSelector('button[type=submit]:disabled');
      assert.equal(await page.evaluate(() => window.loginRequests.length), 2);
    }
    await page.close();
  }
  console.log('Login autofill checks passed: current fields, visibility toggle, retries, exact password characters.');
} finally {
  await browser.close();
}
