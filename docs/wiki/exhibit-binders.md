# Exhibit binders

> Merged features reach the app at the next deployment. If you do not see
> **Exhibit binder** in a project, it has not been deployed yet.

## What it does

Turns documents in a matter into one PDF binder:

- An **index** in front, with the case name, court and case number. Each line
  links to its exhibit, and the PDF's bookmarks do too.
- **Continuous page numbers** on every page, plain (`12`) or with a prefix
  (`SMITH-0012`).
- An optional **title page** in front of each exhibit.

Before building, Cochrane checks every file and tells you what is wrong with
it, so you find the unreadable exhibit now and not at the courthouse.

## How to use it

1. Open the project's **Documents** tab and select the exhibits.
2. Select **Exhibit binder**. You can also open it with nothing selected and
   add documents one at a time.
3. Fill in the binder title and, if you want them on the index, the case name,
   court and case number.
4. Choose the exhibit labels and the page numbering.
5. Put the exhibits in order with the arrows. Labels follow the order; type
   over one to fix it, for example to keep a deposition exhibit number.
6. Edit each description. Add a date or a page range (`1-3, 7`) where needed.
7. Select **Check files** and read the notes under each exhibit. **Fix** stops
   the binder. **Check** does not, but look at it.
8. Select **Build binder**. The PDF is saved to the project's documents.

## What the check looks for

| Note | Cases |
| --- | --- |
| **Fix** | Password-protected or damaged PDFs, spreadsheets, documents removed from the project, and pages the document does not have |
| **Check** | Failed redactions, sticky notes and other markup, scans with no searchable text, sideways pages, files converted from Word or PowerPoint, and missing dates |

The redaction check runs only if your server has the document service switched
on. See [Scanned PDFs and redaction checks](scans-and-redactions.md).

## Tips and limits

- **Look through the finished binder before you file or serve it.** The check
  does not know your court's rules on format, labels or file size.
- The index itself is not numbered, so page 1 is the first page after it.
- Numbers go in the margin and do not replace ones already on the page. If they
  collide, choose another position.
- One binder holds up to 200 exhibits, 3,000 pages and 100 MB of files. For
  more, make volumes and set **First page number** to continue the count.
- A binder is a snapshot. If an exhibit changes, build it again. Your labels
  and dates are kept only while the project's documents page stays open.
- Your original documents are not changed. A signed PDF's electronic signature
  is not valid inside the binder, so keep the original.
- The index prints Western European letters. Cochrane warns you when it has to
  respell a name.

## Related

- [Projects (matters)](projects.md)
- [Trial Prep Pack](trial-prep-pack.md)
- [Scanned PDFs and redaction checks](scans-and-redactions.md)
