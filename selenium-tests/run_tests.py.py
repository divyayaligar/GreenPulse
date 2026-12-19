import os, time, unittest, uuid
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.common.exceptions import TimeoutException

BASE = os.getenv("APP_URL", "http://localhost:5173")
EMAIL = os.getenv("TEST_EMAIL", f"selenium_{uuid.uuid4().hex[:8]}@example.com")
PASSWORD = os.getenv("TEST_PASSWORD", "GreenPulseTest123!")
NAME = "Selenium Test User"

class GreenPulseTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        options = webdriver.ChromeOptions()
        if os.getenv("HEADLESS", "0") == "1":
            options.add_argument("--headless=new")
        options.add_argument("--window-size=1440,1000")
        cls.driver = webdriver.Chrome(options=options)
        cls.wait = WebDriverWait(cls.driver, 12)

    @classmethod
    def tearDownClass(cls):
        cls.driver.quit()

    def register_or_login(self):
        d=self.driver
        d.get(BASE + "/register")
        d.find_element(By.ID,"name").send_keys(NAME)
        d.find_element(By.ID,"email").send_keys(EMAIL)
        d.find_element(By.ID,"password").send_keys(PASSWORD)
        d.find_element(By.ID,"register-btn").click()
        try:
            self.wait.until(EC.url_contains("dashboard"))
        except TimeoutException:
            d.get(BASE + "/login")
            d.find_element(By.ID,"email").send_keys(EMAIL)
            d.find_element(By.ID,"password").send_keys(PASSWORD)
            d.find_element(By.ID,"login-btn").click()
            self.wait.until(EC.url_contains("dashboard"))

    def test_01_registration_and_dashboard(self):
        self.register_or_login()
        self.assertIn("dashboard",self.driver.current_url)

    def test_02_public_state_explorer(self):
        self.driver.get(BASE + "/states")
        self.wait.until(EC.presence_of_element_located((By.ID,"state-select")))
        self.assertTrue(self.driver.find_element(By.ID,"state-select").is_displayed())

    def test_03_personal_route_requires_login(self):
        self.driver.get(BASE + "/")
        self.driver.execute_script("localStorage.removeItem('greenpulse_token'); localStorage.removeItem('greenpulse_user');")
        self.driver.get(BASE + "/footprint")
        self.wait.until(EC.url_contains("login"))
        self.assertIn("login",self.driver.current_url)

    def test_04_login_and_footprint_calculation(self):
        self.register_or_login()
        self.driver.get(BASE + "/footprint")
        self.wait.until(EC.presence_of_element_located((By.ID,"calculate-btn")))
        self.driver.find_element(By.ID,"calculate-btn").click()
        self.wait.until(EC.text_to_be_present_in_element((By.CLASS_NAME,"result-number"),"kg CO₂e"))
        self.assertIn("kg CO₂e",self.driver.find_element(By.CLASS_NAME,"result-number").text)

    def test_05_save_footprint_log(self):
        self.register_or_login()
        self.driver.get(BASE + "/footprint")
        self.driver.find_element(By.ID,"calculate-btn").click()
        self.wait.until(EC.presence_of_element_located((By.ID,"save-log-btn")))
        self.driver.find_element(By.ID,"save-log-btn").click()
        self.wait.until(EC.text_to_be_present_in_element((By.CLASS_NAME,"feedback"),"Saved"))
        self.assertIn("Saved",self.driver.find_element(By.CLASS_NAME,"feedback").text)

    def test_06_state_comparison_page(self):
        self.register_or_login()
        self.driver.get(BASE + "/compare")
        self.wait.until(EC.presence_of_element_located((By.CLASS_NAME,"state-chips")))
        chips=self.driver.find_elements(By.CLASS_NAME,"state-chip")
        self.assertGreaterEqual(len(chips),2)
        chips[0].click(); chips[1].click()
        self.driver.find_element(By.XPATH,"//button[contains(.,'Compare selected states')]").click()
        self.wait.until(EC.presence_of_element_located((By.CLASS_NAME,"chart-box")))
        self.assertTrue(self.driver.find_element(By.CLASS_NAME,"chart-box").is_displayed())

    def test_07_what_if_lab(self):
        self.register_or_login()
        self.driver.get(BASE + "/simulator")
        self.wait.until(EC.presence_of_element_located((By.CLASS_NAME,"saving-big")))
        self.assertIn("kg saved",self.driver.find_element(By.CLASS_NAME,"saving-big").text)

    def test_08_quiz_page(self):
        self.register_or_login()
        self.driver.get(BASE + "/quiz")
        self.wait.until(lambda d: len(d.find_elements(By.CLASS_NAME,"question")) > 0)
        self.assertGreater(len(self.driver.find_elements(By.CLASS_NAME,"question")),0)

    def test_09_challenges_page(self):
        self.register_or_login()
        self.driver.get(BASE + "/challenges")
        self.wait.until(EC.presence_of_element_located((By.CLASS_NAME,"challenge-card")))
        self.assertGreater(len(self.driver.find_elements(By.CLASS_NAME,"challenge-card")),0)

    def test_10_leaderboard_page(self):
        self.register_or_login()
        self.driver.get(BASE + "/leaderboard")
        self.wait.until(EC.presence_of_element_located((By.TAG_NAME,"table")))
        self.assertTrue(self.driver.find_element(By.TAG_NAME,"table").is_displayed())

if __name__ == "__main__":
    suite=unittest.defaultTestLoader.loadTestsFromTestCase(GreenPulseTests)
    runner=unittest.TextTestRunner(verbosity=2)
    result=runner.run(suite)
    with open("test-report.txt","w",encoding="utf-8") as f:
        f.write(f"GreenPulse Selenium Report\nTests run: {result.testsRun}\n")
        f.write(f"Failures: {len(result.failures)}\nErrors: {len(result.errors)}\n")
        f.write("\nFAILURES\n")
        for test,err in result.failures+result.errors:
            f.write(f"\n{test}\n{err}\n")
    raise SystemExit(not result.wasSuccessful())
