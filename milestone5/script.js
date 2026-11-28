var searchTerm = "";
var currentPage = 1;
var resultsPerPage = 10;
var searchResults = [];
var bookAuthors = {};
var detailsRequest = null;
$(document).ready(function() {
    $("#searchButton").click(function() {
        searchBooks();
    });
    $("#searchInput").keypress(function(event) {
        if (event.which == 13) {
            searchBooks();
        }
    });
    $("#gridViewButton").click(function() {
        $("#results").removeClass("book-list").addClass("book-grid row-cols-sm-2 row-cols-lg-4");
        $("#gridViewButton").addClass("active").attr("aria-pressed", "true");
        $("#listViewButton").removeClass("active").attr("aria-pressed", "false");
    });
    $("#listViewButton").click(function() {
        $("#results").removeClass("book-grid row-cols-sm-2 row-cols-lg-4").addClass("book-list");
        $("#listViewButton").addClass("active").attr("aria-pressed", "true");
        $("#gridViewButton").removeClass("active").attr("aria-pressed", "false");
    });
    $("#gridViewButton").addClass("active").attr("aria-pressed", "true");
    $("#listViewButton").attr("aria-pressed", "false");
    $("#results, #bookshelf").on("click", ".detailsButton", function() {
        var bookKey = $(this).attr("data-key");
        getBookDetails(bookKey);
        document.getElementById("detailsSection").scrollIntoView();
    });
    $("#searchNav, .navbar a[href='#searchSection']").click(function(event) {
        event.preventDefault();
        $("#searchSection, #resultsSection").show();
        $("#collectionSection").hide();
        $("#searchNav").addClass("active");
        $("#collectionNav").removeClass("active");
        document.getElementById("searchSection").scrollIntoView();
    });
    $("#collectionNav, .navbar a[href='#collectionSection']").click(function(event) {
        event.preventDefault();
        $("#searchSection, #resultsSection").hide();
        $("#collectionSection").show();
        $("#collectionNav").addClass("active");
        $("#searchNav").removeClass("active");
        document.getElementById("collectionSection").scrollIntoView();
    });
    $(".navbar .nav-link").click(function() {
        if ($("#mainNav").hasClass("show")) {
            $(".navbar-toggler").click();
        }
    });
    $("#collectionSection").hide();
    getCollection();
});
// Display loading indicator
function showLoading(element, message) {
    $(element).html("<div class='text-center w-100 p-3'>" +
        "<div class='spinner-border' aria-hidden='true'></div>" +
        "<p>" + message + "</p></div>");
}
// Search for books
function searchBooks() {
    var newSearch = $("#searchInput").val().trim();
    if (newSearch == "") {
        $("#searchMessage").html("<div class='alert alert-warning'>Please enter a search term.</div>");
        return;
    }
    if ($("#searchButton").prop("disabled")) {
        return;
    }
    if (detailsRequest != null) {
        detailsRequest.abort();
    }
    searchTerm = newSearch;
    currentPage = 1;
    searchResults = [];
    $("#searchMessage, #resultCount, #pageSelection").html("");
    showLoading("#results", "Loading books...");
    $("#bookDetails").html("<p>Select a book to view its details.</p>");
    $("#searchButton").prop("disabled", true);
    $("#searchInput").prop("disabled", true);
    $.ajax({
        url: "https://openlibrary.org/search.json",
        type: "GET",
        data: {
            q: searchTerm,
            limit: 50,
            fields: "key,title,cover_i,author_name"
        },
        dataType: "json",
        success: function(data) {
            searchResults = data.docs || [];
            $("#resultCount").text(searchResults.length + " books retrieved");
            if (searchResults.length == 0) {
                $("#results").html("<div class='alert alert-info w-100'>No books found. Please try another search.</div>");
                return;
            }
            for (var i = 0; i < searchResults.length; i++) {
                var book = searchResults[i];
                bookAuthors[book.key] = book.author_name;
            }
            displayBooks();
        },
        error: function() {
            $("#results").html("<div class='alert alert-danger w-100'>Unable to retrieve books. Please try again.</div>");
        },
        complete: function() {
            $("#searchButton").prop("disabled", false);
            $("#searchInput").prop("disabled", false);
        }
    });
}
// Display books using Mustache
function displayBooks() {
    var start = (currentPage - 1) * resultsPerPage;
    var end = start + resultsPerPage;
    var books = [];
    for (var i = start; i < end && i < searchResults.length; i++) {
        var book = searchResults[i];
        books.push({
            key: book.key,
            title: book.title,
            author: book.author_name ? book.author_name.join(", ") : "Unknown Author",
            cover: book.cover_i ? "https://covers.openlibrary.org/b/id/" + book.cover_i + "-M.jpg?default=false" : ""
        });
    }
    var template = $("#bookTemplate").html();
    $("#results").html(Mustache.render(template, {books: books}));
    displayPagination();
}
// Display pagination controls
function displayPagination() {
    var totalPages = Math.ceil(searchResults.length / resultsPerPage);
    var pageHTML = "<p>Page " + currentPage + " of " + totalPages + "</p>";
    pageHTML += "<ul class='pagination justify-content-center flex-wrap'>";
    if (currentPage > 1) {
        pageHTML += "<li class='page-item'><button class='page-link' onclick='changePage(" + (currentPage - 1) + ")'>Previous</button></li>";
    }
    for (var i = 1; i <= totalPages; i++) {
        if (i == currentPage) {
            pageHTML += "<li class='page-item active'><button class='page-link' aria-current='page'>" + i + "</button></li>";
        } else {
            pageHTML += "<li class='page-item'><button class='page-link' onclick='changePage(" + i + ")'>" + i + "</button></li>";
        }
    }
    if (currentPage < totalPages) {
        pageHTML += "<li class='page-item'><button class='page-link' onclick='changePage(" + (currentPage + 1) + ")'>Next</button></li>";
    }
    pageHTML += "</ul>";
    $("#pageSelection").html(pageHTML);
}
// Change results page
function changePage(page) {
    var totalPages = Math.ceil(searchResults.length / resultsPerPage);
    if (page >= 1 && page <= totalPages) {
        currentPage = page;
        displayBooks();
    }
}
// Get book details
function getBookDetails(workId) {
    if (detailsRequest != null) {
        detailsRequest.abort();
    }
    var bookId = workId.replace("/works/", "");
    showLoading("#bookDetails", "Loading book details...");
    detailsRequest = $.ajax({
        url: "https://openlibrary.org/works/" + bookId + ".json",
        type: "GET",
        dataType: "json",
        success: function(book) {
            var description = "Description unavailable.";
            if (book.description) {
                if (typeof book.description == "string") {
                    description = book.description;
                } else if (book.description.value) {
                    description = book.description.value;
                }
            }
            var subjects = [];
            if (book.subjects) {
                for (var i = 0; i < book.subjects.length && i < 10; i++) {
                    subjects.push({name: book.subjects[i]});
                }
            }
            var bookData = {
                title: book.title,
                workId: bookId,
                author: bookAuthors[workId] ? bookAuthors[workId].join(", ") : "Author information unavailable.",
                description: description,
                subjects: subjects,
                firstPublishDate: book.first_publish_date || "Not available",
                cover: book.covers && book.covers.length > 0 ? "https://covers.openlibrary.org/b/id/" + book.covers[0] + "-M.jpg?default=false" : "",
                bookUrl: "https://openlibrary.org/works/" + bookId
            };
            var template = $("#detailsTemplate").html();
            $("#bookDetails").html(Mustache.render(template, bookData));
        },
        error: function(xhr, status) {
            if (status != "abort") {
                $("#bookDetails").html("<div class='alert alert-danger'>Unable to retrieve book details. Please try again.</div>");
            }
        }
    });
}
// Get History book collection
function getCollection() {
    showLoading("#bookshelf", "Loading book collection...");
    $.ajax({
        url: "https://openlibrary.org/subjects/history.json",
        type: "GET",
        data: {
            limit: 10
        },
        dataType: "json",
        success: function(data) {
            if (!data.works || data.works.length == 0) {
                $("#bookshelf").html("<div class='alert alert-info'>No books available in this collection.</div>");
                return;
            }
            var books = [];
            for (var i = 0; i < data.works.length; i++) {
                var book = data.works[i];
                var authors = [];
                if (book.authors) {
                    for (var j = 0; j < book.authors.length; j++) {
                        authors.push(book.authors[j].name);
                    }
                }
                bookAuthors[book.key] = authors;
                books.push({
                    key: book.key,
                    title: book.title,
                    author: authors.length > 0 ? authors.join(", ") : "Unknown Author",
                    cover: book.cover_id ? "https://covers.openlibrary.org/b/id/" + book.cover_id + "-M.jpg?default=false" : ""
                });
            }
            var template = $("#collectionTemplate").html();
            $("#bookshelf").html(Mustache.render(template, {books: books}));
        },
        error: function() {
            $("#bookshelf").html("<div class='alert alert-danger'>Unable to retrieve the book collection. Please try again later.</div>");
        }
    });
}