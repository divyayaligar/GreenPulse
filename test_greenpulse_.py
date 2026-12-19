

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

options = Options()
options.add_experimental_option("detach", True)

driver = webdriver.Chrome(options=options)
wait = WebDriverWait(driver, 10)

driver.get("http://localhost:5173")

print("Homepage opened successfully")

# Find and click the State Explorer navigation link
state_link = wait.until(
    EC.element_to_be_clickable(
        (By.LINK_TEXT, "State Explorer")
    )
)

state_link.click()

print("Current URL:", driver.current_url)
print("Navigation test completed")

input("Press Enter to close the browser...")
driver.quit()
