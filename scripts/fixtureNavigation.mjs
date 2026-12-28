// The fixture stage identifies the card. Its score opens the match and its teams open profiles.
export async function openGroupAFirstFixture(page){
  const fixture=page.locator('.fixture-tile').filter({has:page.getByText(/Group A.*MD 1\b/i)}).first()
  await fixture.getByRole('button',{name:/^Open match:/}).click()
}
