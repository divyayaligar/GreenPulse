"""
GreenPulse - full front-end Selenium test suite
================================================
Covers every page and feature in frontend/src/App.jsx:
  landing, register, login, logout, route protection, session persistence,
  responsive menu, India Explorer (state/year/map/chips), State Battle,
  footprint calculator (calculation, validation, save, diary), dashboard,
  What-if Lab, quiz, eco missions, garden, leaderboard, pledges + tree
  estimate, and the admin panel (optional).

HOW TO RUN
----------
1. Start MySQL, the backend (npm run dev) and the frontend (npm run dev).
2. Put this file in the selenium-tests folder, then:
       pip install -r requirements.txt
       python run_frontend_tests.py

OPTIONAL ENVIRONMENT VARIABLES
------------------------------
  APP_URL         default http://localhost:5173
  HEADLESS        1 to run without opening a browser window (default 0)
  TEST_EMAIL / TEST_PASSWORD   use an existing normal account
  ADMIN_EMAIL / ADMIN_PASSWORD enable the admin-panel tests (create the admin with
                  `npm run create-admin` in the backend folder)

OUTPUT
------
  test-report.txt         pass/fail table with durations and error details
  screenshots/            one screenshot per test (name shows PASS/FAIL)

NOTES
-----
* Expected numbers (for example 239.65 kg) come from the factors in
  backend/src/config/emissionFactors.js. If you change the factors, update
  the constants in the DEFAULTS section below.
* The tests create a new user each run, and the admin tests add one quiz
  question and one challenge to the database.
"""
import os
import re
import time
import unittest
import uuid

from selenium import webdriver
from selenium.common.exceptions import (ElementClickInterceptedException,
                                        TimeoutException)
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import Select, WebDriverWait

BASE = os.getenv("APP_URL", "http://localhost:5173").rstrip("/")
DELAY = 3  # seconds to pause so page changes and actions are visible
RUN_ID = uuid.uuid4().hex[:8]
EXISTING_ACCOUNT = bool(os.getenv("TEST_EMAIL"))
EMAIL = os.getenv("TEST_EMAIL", f"selenium_{RUN_ID}@example.com")
PASSWORD = os.getenv("TEST_PASSWORD", "GreenPulseTest123!")
NAME = f"Selenium {RUN_ID}"
ADMIN_EMAIL = os.getenv("ADMIN_EMAIL")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD")
SHOT_DIR = "screenshots"

# ---- DEFAULTS (derived from the default form values and emission factors) ----
DEFAULT_TOTAL = "239.65"         # default inputs
RENEWABLE_100_TOTAL = "155.65"   # renewable share 100% (electricity becomes 0)
HIGH_MEAT_TOTAL = "266.65"       # diet = meat-heavy
RECORDS_PER_STATE = "45"         # CSV: 1980-2024


class GreenPulseFrontend(unittest.TestCase):
    activities = 0   # quizzes + missions completed by the test user (for garden test)

    # ------------------------------------------------------------ setup
    @classmethod
    def setUpClass(cls):
        opts = webdriver.ChromeOptions()
        if os.getenv("HEADLESS", "0") == "1":
            opts.add_argument("--headless=new")
        opts.add_argument("--window-size=1440,1000")
        cls.driver = webdriver.Chrome(options=opts)
        cls.wait = WebDriverWait(cls.driver, 15)
        os.makedirs(SHOT_DIR, exist_ok=True)

    @classmethod
    def tearDownClass(cls):
        cls.driver.quit()

    # ---------------------------------------------------------- helpers
    @property
    def d(self):
        return self.driver

    def open(self, path):
        self.d.get(BASE + path)
        time.sleep(DELAY)

    def css(self, selector, timeout=None):
        w = WebDriverWait(self.d, timeout) if timeout else self.wait
        return w.until(EC.visibility_of_element_located((By.CSS_SELECTOR, selector)))

    def xp(self, xpath):
        return self.wait.until(EC.visibility_of_element_located((By.XPATH, xpath)))

    def all_css(self, selector):
        return self.d.find_elements(By.CSS_SELECTOR, selector)

    def click(self, el):
        self.d.execute_script("arguments[0].scrollIntoView({block:'center'});", el)
        time.sleep(1)
        try:
            el.click()
        except ElementClickInterceptedException:
            self.d.execute_script("arguments[0].click();", el)
        time.sleep(DELAY)

    def set_value(self, el, value):
        """Set a React-controlled input/textarea and fire the input event."""
        self.d.execute_script(
            """const el=arguments[0],v=String(arguments[1]);
               const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
               Object.getOwnPropertyDescriptor(proto,'value').set.call(el,v);
               el.dispatchEvent(new Event('input',{bubbles:true}));""", el, value)

    def type_into(self, el, text):
        el.clear()
        el.send_keys(text)

    def field(self, label):
        """Footprint form input located by its label text."""
        return self.xp(f"//label[normalize-space()='{label}']/following-sibling::input[1]")

    def h1(self):
        return self.css("h1").text

    def wait_text(self, selector, contains):
        self.wait.until(lambda d: contains in d.find_element(By.CSS_SELECTOR, selector).text)
        return self.css(selector).text

    def button(self, text):
        return self.xp(f"//button[contains(normalize-space(.),'{text}')]")

    def storage(self, key):
        return self.d.execute_script("return localStorage.getItem(arguments[0]);", key)

    def valid(self, el):
        return self.d.execute_script("return arguments[0].checkValidity();", el)

    def stat(self, label):
        return self.xp(f"//div[contains(@class,'stat-card')][.//span[normalize-space()='{label}']]/b").text

    def register(self, name=NAME, email=EMAIL, password=PASSWORD):
        self.open("/register")
        self.css("#name").send_keys(name)
        self.css("#email").send_keys(email)
        self.css("#password").send_keys(password)
        self.click(self.css("#register-btn"))

    def login(self, email=EMAIL, password=PASSWORD):
        self.open("/login")
        self.css("#email").send_keys(email)
        self.css("#password").send_keys(password)
        self.click(self.css("#login-btn"))
        self.wait.until(EC.url_contains("/dashboard"))

    def ensure_logged_in(self):
        self.open("/")
        if self.storage("greenpulse_token"):
            return
        try:
            self.login()
        except TimeoutException:
            self.register()
            self.wait.until(EC.url_contains("/dashboard"))

    def logout(self):
        self.click(self.css("button.logout"))

    def clear_session(self):
        self.open("/")
        self.d.execute_script("localStorage.clear();")

    def calculate(self, expected_total=None):
        self.click(self.css("#calculate-btn"))
        if expected_total:
            self.wait.until(lambda d: expected_total in d.find_element(By.CSS_SELECTOR, ".result-number").text)
        else:
            self.wait.until(lambda d: "kg CO₂e" in d.find_element(By.CSS_SELECTOR, ".result-number").text)
        return self.css(".result-number").text

    def breakdown(self):
        out = {}
        for row in self.all_css(".result-panel .breakdown > div"):
            out[row.find_element(By.TAG_NAME, "span").text] = row.find_element(By.TAG_NAME, "b").text
        return out

    # ================================================================
    # 01-09  PUBLIC PAGES AND AUTHENTICATION
    # ================================================================
    def test_01_landing_page(self):
        self.clear_session()
        self.open("/")
        self.assertIn("Understand your impact", self.h1())
        for text in ("Log in", "Get started", "Start your journey", "Explore state data"):
            self.assertTrue(self.d.find_elements(By.XPATH, f"//a[contains(.,'{text}')]"), text)
        self.assertIn("Educational sustainability project", self.css("footer").text)
        self.assertEqual(len(self.all_css(".landing-stats > div")), 3)

    def test_02_landing_navigation(self):
        self.open("/")
        self.click(self.xp("//a[contains(.,'Log in')]"))
        self.wait.until(EC.url_contains("/login"))
        self.assertIn("Welcome back", self.css(".auth-card h2").text)
        self.open("/")
        self.click(self.xp("//a[contains(.,'Get started')]"))
        self.wait.until(EC.url_contains("/register"))
        self.assertIn("Create your account", self.css(".auth-card h2").text)
        self.open("/")
        self.click(self.xp("//a[contains(.,'Explore state data')]"))
        self.wait.until(EC.url_contains("/states"))
        self.css("#state-select")

    def test_03_login_register_links_switch(self):
        self.open("/login")
        self.click(self.xp("//a[normalize-space()='Create an account']"))
        self.wait.until(EC.url_contains("/register"))
        self.click(self.xp("//a[normalize-space()='Log in']"))
        self.wait.until(EC.url_contains("/login"))

    def test_04_register_form_validation(self):
        self.open("/register")
        self.assertFalse(self.valid(self.css("form")), "empty form must be invalid")
        self.css("#name").send_keys("Test User")
        self.css("#email").send_keys("not-an-email")
        self.css("#password").send_keys("short")
        self.assertFalse(self.valid(self.css("#email")), "bad email accepted")
        self.assertFalse(self.valid(self.css("#password")), "7-or-fewer character password accepted")

    def test_05_register_new_user(self):
        if EXISTING_ACCOUNT:
            self.skipTest("TEST_EMAIL supplied; using an existing account")
        self.clear_session()
        self.register()
        self.wait.until(EC.url_contains("/dashboard"))
        self.assertIn("Your green dashboard", self.h1())
        self.assertIn(NAME, self.css(".top-user").text)
        self.assertTrue(self.storage("greenpulse_token"))

    def test_06_logout(self):
        self.ensure_logged_in()
        self.open("/dashboard")
        self.logout()
        self.wait.until(EC.url_contains("/login"))
        self.assertIsNone(self.storage("greenpulse_token"))

    def test_07_register_duplicate_email_rejected(self):
        if EXISTING_ACCOUNT:
            self.skipTest("TEST_EMAIL supplied; using an existing account")
        self.clear_session()
        self.register()
        msg = self.css(".error-msg").text
        self.assertIn("already exists", msg)

    def test_08_login_wrong_password(self):
        self.clear_session()
        self.open("/login")
        self.css("#email").send_keys(EMAIL)
        self.css("#password").send_keys("WrongPassword!1")
        self.click(self.css("#login-btn"))
        self.assertIn("incorrect", self.css(".error-msg").text)
        self.assertIn("/login", self.d.current_url)

    def test_09_login_success_and_persistence(self):
        self.clear_session()
        self.login()
        self.assertIn("Your green dashboard", self.h1())
        self.d.refresh()                      # token is kept in localStorage
        self.assertIn("Your green dashboard", self.h1())
        self.assertIn("/dashboard", self.d.current_url)

    # ================================================================
    # 10-13  ROUTE PROTECTION AND NAVIGATION
    # ================================================================
    def test_10_protected_routes_redirect_to_login(self):
        self.clear_session()
        for path in ("/dashboard", "/compare", "/footprint", "/simulator", "/garden",
                     "/challenges", "/quiz", "/leaderboard", "/impact"):
            self.open(path)
            self.wait.until(EC.url_contains("/login"))

    def test_11_sidebar_navigation_all_pages(self):
        self.ensure_logged_in()
        pages = [("/compare", "Compare the states"), ("/footprint", "Calculate your footprint"),
                 ("/simulator", "Imagine a greener routine"), ("/garden", "Grow your Green Garden"),
                 ("/challenges", "Turn good intentions into action"), ("/quiz", "Test your green knowledge"),
                 ("/leaderboard", "Green champions"), ("/impact", "Make a commitment"),
                 ("/dashboard", "Your green dashboard")]
        self.open("/dashboard")
        for href, title in pages:
            self.click(self.css(f"a.nav-link[href='{href}']"))
            self.wait.until(lambda d, t=title: t in d.find_element(By.TAG_NAME, "h1").text)
        self.click(self.css("a.nav-link[href='/states']"))
        self.assertIn("Explore state emissions", self.h1())

    def test_12_unknown_route_redirects(self):
        self.ensure_logged_in()
        self.open("/this-page-does-not-exist")
        self.wait.until(EC.url_contains("/dashboard"))

    def test_13_mobile_menu_toggle(self):
        self.ensure_logged_in()
        self.d.set_window_size(390, 844)
        try:
            self.open("/dashboard")
            btn = self.css(".menu-btn")
            self.click(btn)
            self.wait.until(lambda d: "open" in d.find_element(By.CSS_SELECTOR, ".sidebar").get_attribute("class"))
            self.click(self.css("a.nav-link[href='/quiz']"))
            self.wait.until(EC.url_contains("/quiz"))
        finally:
            self.d.set_window_size(1440, 1000)

    # ================================================================
    # 14-18  INDIA EXPLORER (public)
    # ================================================================
    def test_14_explorer_is_public_and_loads(self):
        self.clear_session()
        self.open("/states")
        self.assertIn("Explore state emissions", self.h1())
        sel = Select(self.css("#state-select"))
        self.assertGreaterEqual(len(sel.options), 2)
        self.wait.until(lambda d: len(d.find_elements(By.CSS_SELECTOR, ".stat-card")) >= 6)
        self.assertEqual(self.stat("Records"), RECORDS_PER_STATE)

    def test_15_explorer_state_selection_updates_chart(self):
        self.open("/states")
        sel = Select(self.css("#state-select"))
        target = sel.options[1].text
        sel.select_by_visible_text(target)
        self.wait.until(lambda d: target in d.find_element(By.CSS_SELECTOR, ".chart-panel h3").text)
        canvas = self.css(".chart-box canvas")
        self.assertGreater(canvas.size["width"], 0)
        self.assertIn("Carbon emissions", self.css(".chart-panel h3").text)

    def test_16_explorer_year_selection(self):
        self.open("/states")
        years = Select(self.css("#map-year"))
        year = years.options[1].text
        years.select_by_visible_text(year)
        self.wait.until(lambda d: year in d.find_element(By.CSS_SELECTOR, ".map-selected").text
                        or "No record" in d.find_element(By.CSS_SELECTOR, ".map-selected").text)

    def test_17_explorer_state_chips_sync_with_dropdown(self):
        self.open("/states")
        chips = self.wait.until(lambda d: d.find_elements(By.CSS_SELECTOR, ".map-state-list .state-chip") or False)
        name = chips[2].text
        self.click(chips[2])
        self.wait.until(lambda d: d.find_element(By.CSS_SELECTOR, ".map-state-list .state-chip.selected").text == name)
        self.assertEqual(Select(self.css("#state-select")).first_selected_option.text, name)

    def test_18_explorer_map_or_fallback_displayed(self):
        self.open("/states")
        self.wait.until(lambda d: d.find_elements(By.CSS_SELECTOR, "svg.india-map, .map-fallback"))
        self.assertTrue(self.css(".map-legend").is_displayed())
        paths = self.all_css("svg.india-map path.map-state")
        if paths:                                  # GeoJSON loaded (needs internet)
            self.click(paths[0])

    # ================================================================
    # 19-21  STATE BATTLE
    # ================================================================
    def test_19_compare_requires_two_states(self):
        self.ensure_logged_in()
        self.open("/compare")
        chips = self.wait.until(lambda d: d.find_elements(By.CSS_SELECTOR, ".state-chips .state-chip") or False)
        btn = self.button("Compare selected states")
        self.assertFalse(btn.is_enabled())
        self.click(chips[0])
        self.assertFalse(self.button("Compare selected states").is_enabled())
        self.click(chips[1])
        self.assertTrue(self.button("Compare selected states").is_enabled())

    def test_20_compare_limits_to_three_and_can_deselect(self):
        self.ensure_logged_in()
        self.open("/compare")
        chips = self.wait.until(lambda d: d.find_elements(By.CSS_SELECTOR, ".state-chips .state-chip") or False)
        for i in range(4):
            self.click(chips[i])
        self.assertEqual(len(self.all_css(".state-chip.selected")), 3)
        self.assertIn("3/3", self.css(".source-tag").text)
        self.click(chips[0])
        self.assertEqual(len(self.all_css(".state-chip.selected")), 2)

    def test_21_compare_shows_chart_and_table(self):
        self.ensure_logged_in()
        self.open("/compare")
        chips = self.wait.until(lambda d: d.find_elements(By.CSS_SELECTOR, ".state-chips .state-chip") or False)
        for i in range(3):
            self.click(chips[i])
        self.click(self.button("Compare selected states"))
        self.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, ".chart-box canvas")))
        self.assertEqual(len(self.all_css(".table-wrap tbody tr")), 3)
        self.assertIn("Historical emissions comparison", self.css(".chart-panel h3").text)

    # ================================================================
    # 22-27  FOOTPRINT CALCULATOR
    # ================================================================
    def test_22_footprint_default_calculation(self):
        self.ensure_logged_in()
        self.open("/footprint")
        text = self.calculate(DEFAULT_TOTAL)
        self.assertIn("kg CO₂e", text)
        bd = self.breakdown()
        self.assertEqual(list(bd), ["Electricity", "Cooking fuel", "Personal transport", "Public transport",
                                    "Air travel", "Food", "Waste", "Shopping"])
        self.assertEqual(bd["Electricity"], "84 kg")
        self.assertIn("Electricity", self.css(".largest-category").text)
        self.assertGreaterEqual(len(self.all_css(".result-panel p.tip-row")), 1)
        self.assertIn("not an official", self.css(".tiny-note").text)

    def test_23_footprint_renewable_changes_result(self):
        self.ensure_logged_in()
        self.open("/footprint")
        self.set_value(self.field("Share from renewable electricity (%)"), 100)
        self.calculate(RENEWABLE_100_TOTAL)
        self.assertEqual(self.breakdown()["Electricity"], "0 kg")
        self.assertIn("Food", self.css(".largest-category").text)

    def test_24_footprint_diet_changes_result(self):
        self.ensure_logged_in()
        self.open("/footprint")
        Select(self.xp("//label[normalize-space()='Diet pattern']/following-sibling::select[1]")
               ).select_by_value("highMeat")
        self.calculate(HIGH_MEAT_TOTAL)

    def test_25_footprint_input_validation(self):
        self.ensure_logged_in()
        self.open("/footprint")
        form = self.css("form.footprint-form")
        renew = self.field("Share from renewable electricity (%)")
        self.set_value(renew, 150)
        self.assertFalse(self.valid(form), "renewable share above 100 must be invalid")
        self.set_value(renew, 100)
        self.assertTrue(self.valid(form))
        elec = self.field("Monthly electricity use (kWh)")
        self.set_value(elec, -5)
        self.assertFalse(self.valid(form), "negative electricity must be invalid")
        self.set_value(elec, 100001)
        self.assertFalse(self.valid(form), "electricity above 100000 must be invalid")
        self.set_value(elec, 100000)
        self.assertTrue(self.valid(form))
        meat = self.field("Meat-based meals per week")
        self.set_value(meat, 22)
        self.assertFalse(self.valid(form), "more than 21 meals must be invalid")

    def test_26_footprint_save_entry_and_diary(self):
        self.ensure_logged_in()
        self.open("/footprint")
        self.wait.until(lambda d: "ENTRIES" in d.find_element(By.CSS_SELECTOR, ".panel-head .source-tag").text)
        before = len(self.all_css(".table-wrap tbody tr"))
        self.calculate(DEFAULT_TOTAL)
        self.click(self.css("#save-log-btn"))
        self.assertIn("Saved successfully", self.wait_text(".feedback", "Saved"))
        self.wait.until(lambda d: len(d.find_elements(By.CSS_SELECTOR, ".table-wrap tbody tr")) == before + 1)
        self.assertIn(f"{DEFAULT_TOTAL} kg", self.css(".table-wrap tbody tr").text)

    def test_27_footprint_result_placeholder_before_calculation(self):
        self.ensure_logged_in()
        self.open("/footprint")
        self.assertIn("Your estimate appears here", self.css(".result-panel .empty").text)

    # ================================================================
    # 28-29  DASHBOARD
    # ================================================================
    def test_28_dashboard_cards_after_saving_entry(self):
        self.ensure_logged_in()
        self.open("/dashboard")
        self.wait.until(lambda d: len(d.find_elements(By.CSS_SELECTOR, ".stat-card")) == 4)
        self.wait.until(lambda d: self.stat("Activity entries") not in ("0", ""))
        self.assertGreaterEqual(int(self.stat("Activity entries")), 1)
        self.assertIn("kg", self.stat("Logged footprint"))
        self.assertGreaterEqual(len(self.all_css(".table-wrap tbody tr")), 1)

    def test_29_dashboard_green_advisor(self):
        self.ensure_logged_in()
        self.open("/dashboard")
        cat = self.wait_text(".tip-category", "LARGER LOGGED CATEGORY")
        self.assertIn("ELECTRICITY", cat)          # logged 84 kg electricity vs 1 kg transport
        self.assertGreaterEqual(len(self.all_css(".advisor-panel .tip-row")), 1)
        self.click(self.xp("//a[contains(.,'Try the What-if Lab')]"))
        self.wait.until(EC.url_contains("/simulator"))

    # ================================================================
    # 30-32  WHAT-IF LAB
    # ================================================================
    def test_30_simulator_default_scenario(self):
        self.ensure_logged_in()
        self.open("/simulator")
        self.wait_text(".saving-big", "20 kg saved")   # 100 kg baseline, 20% / 20% reductions
        self.assertIn("50/50", self.css(".assumption").text)

    def test_31_simulator_sliders_update_result(self):
        self.ensure_logged_in()
        self.open("/simulator")
        self.wait_text(".saving-big", "kg saved")
        self.set_value(self.css("input[aria-label='Transport reduction']"), 100)
        self.set_value(self.css("input[aria-label='Electricity reduction']"), 0)
        self.wait_text(".saving-big", "50 kg saved")
        self.assertIn("50%", self.css(".progress span").get_attribute("style"))
        self.set_value(self.css("input[aria-label='Transport reduction']"), 0)
        self.wait_text(".saving-big", "0 kg saved")

    def test_32_simulator_baseline_input(self):
        self.ensure_logged_in()
        self.open("/simulator")
        self.wait_text(".saving-big", "kg saved")
        self.set_value(self.css(".form-panel input[type='number']"), 200)
        self.set_value(self.css("input[aria-label='Transport reduction']"), 50)
        self.set_value(self.css("input[aria-label='Electricity reduction']"), 50)
        self.wait_text(".saving-big", "100 kg saved")
        rows = {r.find_element(By.TAG_NAME, "span").text: r.find_element(By.TAG_NAME, "b").text
                for r in self.all_css(".simulator-result .breakdown > div")}
        self.assertEqual(rows["Baseline"], "200 kg")
        self.assertEqual(rows["New estimate"], "100 kg")

    # ================================================================
    # 33-38  ECO MISSIONS, QUIZ, GARDEN, LEADERBOARD
    # ================================================================
    def test_33_missions_list(self):
        self.ensure_logged_in()
        self.open("/challenges")
        self.wait.until(lambda d: len(d.find_elements(By.CSS_SELECTOR, ".challenge-card")) >= 3)
        card = self.css(".challenge-card")
        self.assertIn("GREEN POINTS", card.text)
        self.assertIn("Mark as completed", card.text)

    def test_34_complete_mission_once_only(self):
        self.ensure_logged_in()
        self.open("/challenges")
        self.wait.until(lambda d: d.find_elements(By.CSS_SELECTOR, ".challenge-card button"))
        btn = self.css(".challenge-card button")
        self.assertTrue(btn.is_enabled())
        self.click(btn)
        self.assertIn("Challenge completed", self.wait_text(".feedback", "completed"))
        self.wait.until(lambda d: not d.find_element(By.CSS_SELECTOR, ".challenge-card button").is_enabled())
        self.assertIn("Completed", self.css(".challenge-card button").text)
        GreenPulseFrontend.activities += 1

    def test_35_quiz_answer_submit_review_replay(self):
        self.ensure_logged_in()
        self.open("/quiz")
        qs = self.wait.until(lambda d: d.find_elements(By.CSS_SELECTOR, ".question") or False)
        self.assertEqual(len(qs), 10, "quiz must serve 10 questions")
        for q in qs:
            self.assertEqual(len(q.find_elements(By.CSS_SELECTOR, "input[type=radio]")), 4)
        submit = lambda: self.button("Submit answers")
        for q in qs[:-1]:
            self.d.execute_script("arguments[0].click();", q.find_element(By.CSS_SELECTOR, "input[type=radio]"))
        self.assertFalse(submit().is_enabled(), "submit must stay disabled until all answered")
        self.d.execute_script("arguments[0].click();", qs[-1].find_element(By.CSS_SELECTOR, "input[type=radio]"))
        self.assertTrue(submit().is_enabled())
        self.click(submit())
        heading = self.wait_text(".quiz-result h2", "You scored")
        score = int(re.search(r"(\d+)/10", heading).group(1))
        points = int(re.search(r"(\d+) green points", self.css(".quiz-result p").text).group(1))
        self.assertEqual(points, score * 10)
        self.assertEqual(len(self.all_css(".quiz-review-item")), 10)
        GreenPulseFrontend.activities += 1
        self.click(self.button("Play again"))
        self.wait.until(lambda d: len(d.find_elements(By.CSS_SELECTOR, ".question")) == 10)
        self.assertEqual(len(self.all_css(".question input[type=radio]:checked")), 0)

    def test_36_garden_reflects_activities(self):
        self.ensure_logged_in()
        self.open("/garden")
        acts = GreenPulseFrontend.activities
        stage = min(5, acts // 2 + 1)
        self.wait_text(".garden-scene h2", f"Garden stage {stage} of 5")
        self.assertIn(f"{acts} completed activities", self.css(".garden-scene p").text)
        self.assertEqual(len(self.all_css(".stat-card")), 2)

    def test_37_leaderboard_table(self):
        self.ensure_logged_in()
        self.open("/leaderboard")
        rows = self.wait.until(lambda d: d.find_elements(By.CSS_SELECTOR, ".table-wrap tbody tr") or False)
        headers = [h.text for h in self.all_css(".table-wrap th")]
        self.assertEqual(headers, ["Rank", "Member", "College", "Green points"])
        if len(rows) < 20:   # the board shows the top 20 only
            self.assertIn(NAME, self.css(".table-wrap").text)

    # ================================================================
    # 38-40  GREEN IMPACT
    # ================================================================
    def test_38_pledge_added_and_counted(self):
        self.ensure_logged_in()
        self.open("/impact")
        counts = lambda: [int(b.text) for b in self.all_css(".pledge-count b")]
        self.wait.until(lambda d: len(d.find_elements(By.CSS_SELECTOR, ".pledge-count b")) == 2)
        community, mine = counts()
        self.click(self.button("Add my pledge"))
        self.assertIn("Pledge added", self.wait_text(".feedback", "Pledge"))
        self.wait.until(lambda d: counts() == [community + 1, mine + 1])

    def test_39_pledge_too_short_rejected(self):
        self.ensure_logged_in()
        self.open("/impact")
        self.set_value(self.css("textarea"), "Hi")
        self.click(self.button("Add my pledge"))
        self.wait.until(lambda d: d.find_element(By.CSS_SELECTOR, ".feedback").text.strip() != "")
        self.assertNotIn("Pledge added", self.css(".feedback").text)

    def test_40_tree_equivalent_estimate(self):
        self.ensure_logged_in()
        self.open("/impact")
        self.set_value(self.xp("//label[contains(.,'CO₂ amount')]/following-sibling::input[1]"), 210)
        self.click(self.button("Estimate tree equivalent"))
        self.assertIn("10 tree-years", self.wait_text(".offset-result b", "tree-years"))   # 210 / 21 kg per tree
        self.assertIn("Illustrative assumption", self.css(".offset-result small").text)
        self.assertGreaterEqual(len(self.all_css(".initiative-list a")), 2)

    # ================================================================
    # 41-43  ADMIN
    # ================================================================
    def test_41_normal_user_cannot_open_admin(self):
        self.ensure_logged_in()
        self.open("/admin")
        self.wait.until(EC.url_contains("/dashboard"))
        self.assertFalse(self.d.find_elements(By.CSS_SELECTOR, "a.nav-link[href='/admin']"))

    def _admin_login(self):
        if not (ADMIN_EMAIL and ADMIN_PASSWORD):
            self.skipTest("Set ADMIN_EMAIL and ADMIN_PASSWORD to run admin tests")
        self.clear_session()
        self.login(ADMIN_EMAIL, ADMIN_PASSWORD)

    def test_42_admin_panel_overview(self):
        self._admin_login()
        self.click(self.css("a.nav-link[href='/admin']"))
        self.assertIn("Admin control centre", self.h1())
        self.wait.until(lambda d: len(d.find_elements(By.CSS_SELECTOR, ".stat-card")) == 4)
        labels = [e.text for e in self.all_css(".stat-card span:first-child")]
        for expected in ("Users", "CSV records", "Quiz questions", "Pledges"):
            self.assertIn(expected, labels)

    def test_43_admin_adds_quiz_question_and_challenge(self):
        self._admin_login()
        self.open("/admin")
        forms = self.wait.until(lambda d: d.find_elements(By.CSS_SELECTOR, "form.form-panel") or False)
        quiz, challenge = forms[0], forms[1]
        texts = quiz.find_elements(By.CSS_SELECTOR, "input")
        for el, val in zip(texts, [f"Selenium question {RUN_ID}?", "Option one", "Option two", "Option three", "Option four"]):
            self.set_value(el, val)
        self.click(quiz.find_element(By.TAG_NAME, "button"))
        self.assertIn("Quiz question added", self.wait_text(".feedback", "added"))
        ch_inputs = challenge.find_elements(By.CSS_SELECTOR, "input")
        self.set_value(ch_inputs[0], f"Selenium mission {RUN_ID}")
        self.set_value(challenge.find_element(By.TAG_NAME, "textarea"), "Created by the automated test suite.")
        self.set_value(ch_inputs[1], 12)
        self.click(challenge.find_element(By.TAG_NAME, "button"))
        self.wait.until(lambda d: "Challenge added" in d.find_element(By.CSS_SELECTOR, ".feedback").text)
        self.open("/challenges")
        self.wait.until(lambda d: f"Selenium mission {RUN_ID}" in d.find_element(By.TAG_NAME, "body").text)


# ====================================================================
# Reporting: screenshot per test + text report
# ====================================================================
class ReportResult(unittest.TextTestResult):
    def __init__(self, *a, **k):
        super().__init__(*a, **k)
        self.rows, self._t0, self._status, self._detail = [], 0, "PASS", ""

    def startTest(self, test):
        super().startTest(test)
        self._t0, self._status, self._detail = time.time(), "PASS", ""

    def addFailure(self, test, err):
        super().addFailure(test, err)
        self._status, self._detail = "FAIL", self._short(err)

    def addError(self, test, err):
        super().addError(test, err)
        self._status, self._detail = "ERROR", self._short(err)

    def addSkip(self, test, reason):
        super().addSkip(test, reason)
        self._status, self._detail = "SKIP", reason

    @staticmethod
    def _short(err):
        return f"{err[0].__name__}: {str(err[1]).strip().splitlines()[0] if str(err[1]).strip() else ''}"

    def stopTest(self, test):
        name = test._testMethodName
        if self._status != "SKIP":
            try:
                test.driver.save_screenshot(os.path.join(SHOT_DIR, f"{name}_{self._status}.png"))
            except Exception:
                pass
        self.rows.append((name, self._status, round(time.time() - self._t0, 2), self._detail))
        super().stopTest(test)


if __name__ == "__main__":
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(GreenPulseFrontend)
    runner = unittest.TextTestRunner(verbosity=2, resultclass=ReportResult)
    result = runner.run(suite)
    count = lambda s: sum(1 for r in result.rows if r[1] == s)
    with open("test-report.txt", "w", encoding="utf-8") as f:
        f.write("GreenPulse Front-end Selenium Report\n")
        f.write(f"Date: {time.strftime('%Y-%m-%d %H:%M:%S')}   URL: {BASE}\n")
        f.write(f"Tests run: {result.testsRun}   Passed: {count('PASS')}   Failed: {count('FAIL')}   "
                f"Errors: {count('ERROR')}   Skipped: {count('SKIP')}\n\n")
        f.write(f"{'Test':<52}{'Status':<8}{'Time(s)':<9}Detail\n" + "-" * 110 + "\n")
        for name, status, secs, detail in result.rows:
            f.write(f"{name:<52}{status:<8}{secs:<9}{detail}\n")
        f.write("\nFULL TRACEBACKS\n")
        for test, tb in result.failures + result.errors:
            f.write(f"\n{test}\n{tb}\n")
    print("\nReport written to test-report.txt; screenshots in ./screenshots/")
    raise SystemExit(not result.wasSuccessful())
