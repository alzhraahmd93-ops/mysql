const express = require("express");
const { initializeDatabase } = require("./db");

const app = express();
app.use(express.json());

let pool;

function handleError(res, error) {
  console.error(error);
  if (error.code === "ER_NO_REFERENCED_ROW_2") {
    return res.status(400).json({ message: "Invalid foreign key value." });
  }
  if (error.code === "ER_ROW_IS_REFERENCED_2") {
    return res.status(409).json({ message: "Cannot delete this record because it is used by another table." });
  }
  return res.status(500).json({ message: "Internal server error." });
}

app.get("/", (req, res) => {
  res.json({ message: "Retail Store API is running" });
});


app.post("/products", async (req, res) => {
  try {
    const { ProductName, Price, StockQuantity, SupplierID } = req.body;
    if (!ProductName || Price === undefined || StockQuantity === undefined || !SupplierID) {
      return res.status(400).json({ message: "ProductName, Price, StockQuantity and SupplierID are required." });
    }
    const [result] = await pool.execute(
      "INSERT INTO Products (ProductName, Price, StockQuantity, SupplierID) VALUES (?, ?, ?, ?)",
      [ProductName, Price, StockQuantity, SupplierID]
    );
    res.status(201).json({ message: "Product created", ProductID: result.insertId });
  } catch (error) { handleError(res, error); }
});

app.get("/products", async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT p.*, s.SupplierName
      FROM Products p
      JOIN Suppliers s ON p.SupplierID = s.SupplierID
      ORDER BY p.ProductID
    `);
    res.json(rows);
  } catch (error) { handleError(res, error); }
});

app.get("/products/:id", async (req, res) => {
  try {
    const [rows] = await pool.execute("SELECT * FROM Products WHERE ProductID = ?", [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: "Product not found" });
    res.json(rows[0]);
  } catch (error) { handleError(res, error); }
});

app.put("/products/:id", async (req, res) => {
  try {
    const { ProductName, Price, StockQuantity, SupplierID } = req.body;
    if (!ProductName || Price === undefined || StockQuantity === undefined || !SupplierID) {
      return res.status(400).json({ message: "Send ProductName, Price, StockQuantity and SupplierID." });
    }
    const [result] = await pool.execute(
      `UPDATE Products
       SET ProductName = ?, Price = ?, StockQuantity = ?, SupplierID = ?
       WHERE ProductID = ?`,
      [ProductName, Price, StockQuantity, SupplierID, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ message: "Product not found" });
    res.json({ message: "Product updated" });
  } catch (error) { handleError(res, error); }
});

// Delete product
app.delete("/products/:id", async (req, res) => {
  try {
    const [result] = await pool.execute("DELETE FROM Products WHERE ProductID = ?", [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ message: "Product not found" });
    res.json({ message: "Product deleted" });
  } catch (error) { handleError(res, error); }
});


app.post("/suppliers", async (req, res) => {
  try {
    const { SupplierName, ContactNumber } = req.body;
    if (!SupplierName) return res.status(400).json({ message: "SupplierName is required." });
    const [result] = await pool.execute(
      "INSERT INTO Suppliers (SupplierName, ContactNumber) VALUES (?, ?)",
      [SupplierName, ContactNumber || null]
    );
    res.status(201).json({ message: "Supplier created", SupplierID: result.insertId });
  } catch (error) { handleError(res, error); }
});

app.get("/suppliers", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM Suppliers ORDER BY SupplierID");
    res.json(rows);
  } catch (error) { handleError(res, error); }
});

app.put("/suppliers/:id", async (req, res) => {
  try {
    const { SupplierName, ContactNumber } = req.body;
    if (!SupplierName) return res.status(400).json({ message: "SupplierName is required." });
    const [result] = await pool.execute(
      "UPDATE Suppliers SET SupplierName = ?, ContactNumber = ? WHERE SupplierID = ?",
      [SupplierName, ContactNumber || null, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ message: "Supplier not found" });
    res.json({ message: "Supplier updated" });
  } catch (error) { handleError(res, error); }
});

app.delete("/suppliers/:id", async (req, res) => {
  try {
    const [result] = await pool.execute("DELETE FROM Suppliers WHERE SupplierID = ?", [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ message: "Supplier not found" });
    res.json({ message: "Supplier deleted" });
  } catch (error) { handleError(res, error); }
});


app.post("/sales", async (req, res) => {
  try {
    const { ProductID, QuantitySold, SaleDate } = req.body;
    if (!ProductID || !QuantitySold || !SaleDate) {
      return res.status(400).json({ message: "ProductID, QuantitySold and SaleDate are required." });
    }
    const [result] = await pool.execute(
      "INSERT INTO Sales (ProductID, QuantitySold, SaleDate) VALUES (?, ?, ?)",
      [ProductID, QuantitySold, SaleDate]
    );
    res.status(201).json({ message: "Sale recorded", SaleID: result.insertId });
  } catch (error) { handleError(res, error); }
});

app.get("/sales", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM Sales ORDER BY SaleID");
    res.json(rows);
  } catch (error) { handleError(res, error); }
});

app.get("/sales/product/:productId", async (req, res) => {
  try {
    const [rows] = await pool.execute(
      "SELECT * FROM Sales WHERE ProductID = ? ORDER BY SaleDate",
      [req.params.productId]
    );
    res.json(rows);
  } catch (error) { handleError(res, error); }
});


app.post("/admin/products/add-category", async (req, res) => {
  try {
    await pool.query("ALTER TABLE Products ADD COLUMN Category VARCHAR(100)");
    res.json({ message: "Category column added" });
  } catch (error) {
    if (error.code === "ER_DUP_FIELDNAME") return res.status(409).json({ message: "Category already exists" });
    handleError(res, error);
  }
});

app.delete("/admin/products/remove-category", async (req, res) => {
  try {
    await pool.query("ALTER TABLE Products DROP COLUMN Category");
    res.json({ message: "Category column removed" });
  } catch (error) {
    if (error.code === "ER_CANT_DROP_FIELD_OR_KEY") return res.status(404).json({ message: "Category does not exist" });
    handleError(res, error);
  }
});

app.patch("/admin/suppliers/contact-number-type", async (req, res) => {
  try {
    await pool.query("ALTER TABLE Suppliers MODIFY ContactNumber VARCHAR(15)");
    res.json({ message: "ContactNumber changed to VARCHAR(15)" });
  } catch (error) { handleError(res, error); }
});

app.patch("/admin/products/product-name-not-null", async (req, res) => {
  try {
    await pool.query("ALTER TABLE Products MODIFY ProductName VARCHAR(100) NOT NULL");
    res.json({ message: "ProductName is now NOT NULL" });
  } catch (error) { handleError(res, error); }
});


app.post("/admin/seed", async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [supplierRows] = await connection.execute(
      "SELECT SupplierID FROM Suppliers WHERE SupplierName = ? AND ContactNumber = ? LIMIT 1",
      ["FreshFoods", "01001234567"]
    );

    let supplierId;
    if (supplierRows.length) {
      supplierId = supplierRows[0].SupplierID;
    } else {
      const [supplierResult] = await connection.execute(
        "INSERT INTO Suppliers (SupplierName, ContactNumber) VALUES (?, ?)",
        ["FreshFoods", "01001234567"]
      );
      supplierId = supplierResult.insertId;
    }

    const sampleProducts = [
      ["Milk", 15.00, 50],
      ["Bread", 10.00, 30],
      ["Eggs", 20.00, 40]
    ];

    const productIds = {};
    for (const [name, price, stock] of sampleProducts) {
      const [existing] = await connection.execute(
        "SELECT ProductID FROM Products WHERE ProductName = ? AND SupplierID = ? LIMIT 1",
        [name, supplierId]
      );
      if (existing.length) {
        productIds[name] = existing[0].ProductID;
      } else {
        const [inserted] = await connection.execute(
          "INSERT INTO Products (ProductName, Price, StockQuantity, SupplierID) VALUES (?, ?, ?, ?)",
          [name, price, stock, supplierId]
        );
        productIds[name] = inserted.insertId;
      }
    }

    const [existingSale] = await connection.execute(
      "SELECT SaleID FROM Sales WHERE ProductID = ? AND QuantitySold = 2 AND SaleDate = ? LIMIT 1",
      [productIds.Milk, "2025-05-20"]
    );
    if (!existingSale.length) {
      await connection.execute(
        "INSERT INTO Sales (ProductID, QuantitySold, SaleDate) VALUES (?, ?, ?)",
        [productIds.Milk, 2, "2025-05-20"]
      );
    }

    await connection.commit();
    res.status(201).json({ message: "Sample data inserted", supplierId, productIds });
  } catch (error) {
    await connection.rollback();
    handleError(res, error);
  } finally {
    connection.release();
  }
});

app.patch("/admin/products/bread-price", async (req, res) => {
  try {
    const [result] = await pool.execute(
      "UPDATE Products SET Price = 25.00 WHERE ProductName = 'Bread'"
    );
    if (!result.affectedRows) return res.status(404).json({ message: "Bread not found" });
    res.json({ message: "Bread price updated to 25.00" });
  } catch (error) { handleError(res, error); }
});

app.delete("/admin/products/eggs", async (req, res) => {
  try {
    const [result] = await pool.execute("DELETE FROM Products WHERE ProductName = 'Eggs'");
    if (!result.affectedRows) return res.status(404).json({ message: "Eggs not found" });
    res.json({ message: "Eggs deleted" });
  } catch (error) { handleError(res, error); }
});


app.get("/reports/total-quantity-sold", async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT p.ProductID, p.ProductName,
             COALESCE(SUM(s.QuantitySold), 0) AS TotalQuantitySold
      FROM Products p
      LEFT JOIN Sales s ON p.ProductID = s.ProductID
      GROUP BY p.ProductID, p.ProductName
      ORDER BY p.ProductID
    `);
    res.json(rows);
  } catch (error) { handleError(res, error); }
});

app.get("/reports/highest-stock", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT * FROM Products ORDER BY StockQuantity DESC LIMIT 1"
    );
    res.json(rows);
  } catch (error) { handleError(res, error); }
});

app.get("/reports/suppliers-starting-with-f", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT * FROM Suppliers WHERE SupplierName LIKE 'F%'"
    );
    res.json(rows);
  } catch (error) { handleError(res, error); }
});

app.get("/reports/never-sold", async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT p.*
      FROM Products p
      LEFT JOIN Sales s ON p.ProductID = s.ProductID
      WHERE s.SaleID IS NULL
    `);
    res.json(rows);
  } catch (error) { handleError(res, error); }
});

app.get("/reports/sales-details", async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT p.ProductName, s.QuantitySold, s.SaleDate
      FROM Sales s
      JOIN Products p ON s.ProductID = p.ProductID
      ORDER BY s.SaleDate
    `);
    res.json(rows);
  } catch (error) { handleError(res, error); }
});

async function startServer() {
  try {
    pool = await initializeDatabase();
    const port = Number(process.env.PORT) || 3000;
    app.listen(port, () => console.log(`Server running on http://localhost:${port}`));
  } catch (error) {
    console.error("Could not start the application:", error);
    process.exit(1);
  }
}

startServer();
