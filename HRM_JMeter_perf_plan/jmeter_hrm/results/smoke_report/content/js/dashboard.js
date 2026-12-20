/*
   Licensed to the Apache Software Foundation (ASF) under one or more
   contributor license agreements.  See the NOTICE file distributed with
   this work for additional information regarding copyright ownership.
   The ASF licenses this file to You under the Apache License, Version 2.0
   (the "License"); you may not use this file except in compliance with
   the License.  You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
*/
var showControllersOnly = false;
var seriesFilter = "";
var filtersOnlySampleSeries = true;

/*
 * Add header in statistics table to group metrics by category
 * format
 *
 */
function summaryTableHeader(header) {
    var newRow = header.insertRow(-1);
    newRow.className = "tablesorter-no-sort";
    var cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Requests";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 3;
    cell.innerHTML = "Executions";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 7;
    cell.innerHTML = "Response Times (ms)";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Throughput";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 2;
    cell.innerHTML = "Network (KB/sec)";
    newRow.appendChild(cell);
}

/*
 * Populates the table identified by id parameter with the specified data and
 * format
 *
 */
function createTable(table, info, formatter, defaultSorts, seriesIndex, headerCreator) {
    var tableRef = table[0];

    // Create header and populate it with data.titles array
    var header = tableRef.createTHead();

    // Call callback is available
    if(headerCreator) {
        headerCreator(header);
    }

    var newRow = header.insertRow(-1);
    for (var index = 0; index < info.titles.length; index++) {
        var cell = document.createElement('th');
        cell.innerHTML = info.titles[index];
        newRow.appendChild(cell);
    }

    var tBody;

    // Create overall body if defined
    if(info.overall){
        tBody = document.createElement('tbody');
        tBody.className = "tablesorter-no-sort";
        tableRef.appendChild(tBody);
        var newRow = tBody.insertRow(-1);
        var data = info.overall.data;
        for(var index=0;index < data.length; index++){
            var cell = newRow.insertCell(-1);
            cell.innerHTML = formatter ? formatter(index, data[index]): data[index];
        }
    }

    // Create regular body
    tBody = document.createElement('tbody');
    tableRef.appendChild(tBody);

    var regexp;
    if(seriesFilter) {
        regexp = new RegExp(seriesFilter, 'i');
    }
    // Populate body with data.items array
    for(var index=0; index < info.items.length; index++){
        var item = info.items[index];
        if((!regexp || filtersOnlySampleSeries && !info.supportsControllersDiscrimination || regexp.test(item.data[seriesIndex]))
                &&
                (!showControllersOnly || !info.supportsControllersDiscrimination || item.isController)){
            if(item.data.length > 0) {
                var newRow = tBody.insertRow(-1);
                for(var col=0; col < item.data.length; col++){
                    var cell = newRow.insertCell(-1);
                    cell.innerHTML = formatter ? formatter(col, item.data[col]) : item.data[col];
                }
            }
        }
    }

    // Add support of columns sort
    table.tablesorter({sortList : defaultSorts});
}

$(document).ready(function() {

    // Customize table sorter default options
    $.extend( $.tablesorter.defaults, {
        theme: 'blue',
        cssInfoBlock: "tablesorter-no-sort",
        widthFixed: true,
        widgets: ['zebra']
    });

    var data = {"OkPercent": 100.0, "KoPercent": 0.0};
    var dataset = [
        {
            "label" : "FAIL",
            "data" : data.KoPercent,
            "color" : "#FF6347"
        },
        {
            "label" : "PASS",
            "data" : data.OkPercent,
            "color" : "#9ACD32"
        }];
    $.plot($("#flot-requests-summary"), dataset, {
        series : {
            pie : {
                show : true,
                radius : 1,
                label : {
                    show : true,
                    radius : 3 / 4,
                    formatter : function(label, series) {
                        return '<div style="font-size:8pt;text-align:center;padding:2px;color:white;">'
                            + label
                            + '<br/>'
                            + Math.round10(series.percent, -2)
                            + '%</div>';
                    },
                    background : {
                        opacity : 0.5,
                        color : '#000'
                    }
                }
            }
        },
        legend : {
            show : true
        }
    });

    // Creates APDEX table
    createTable($("#apdexTable"), {"supportsControllersDiscrimination": true, "overall": {"data": [1.0, 500, 1500, "Total"], "isController": false}, "titles": ["Apdex", "T (Toleration threshold)", "F (Frustration threshold)", "Label"], "items": [{"data": [1.0, 500, 1500, "SEARCH.1 GET /employees/search"], "isController": false}, {"data": [1.0, 500, 1500, "PAY.1 GET /payrolls/me"], "isController": false}, {"data": [1.0, 500, 1500, "PAY.2 GET /employees/me"], "isController": false}, {"data": [1.0, 500, 1500, "REPORT.3 GET /employees/stats"], "isController": false}, {"data": [1.0, 500, 1500, "LSUB.1 POST /leave-requests"], "isController": false}, {"data": [1.0, 500, 1500, "REPORT.1 GET /payrolls/month/{m}/year/{y}"], "isController": false}, {"data": [1.0, 500, 1500, "ATT.1 GET /attendances/me/today"], "isController": false}, {"data": [1.0, 500, 1500, "LOGIN.2 GET /employees/me"], "isController": false}, {"data": [1.0, 500, 1500, "LOGIN.1 POST /auth/login"], "isController": false}, {"data": [1.0, 500, 1500, "LAPP.2 PUT /leave-requests/{id}/approve"], "isController": false}, {"data": [1.0, 500, 1500, "REPORT.2 GET /attendances/stats"], "isController": false}, {"data": [1.0, 500, 1500, "LAPP.1 GET /leave-requests/pending"], "isController": false}, {"data": [1.0, 500, 1500, "ATT.2 GET /attendances/me/history"], "isController": false}, {"data": [1.0, 500, 1500, "SETUP.1 POST /auth/login (1 lan/VU)"], "isController": false}]}, function(index, item){
        switch(index){
            case 0:
                item = item.toFixed(3);
                break;
            case 1:
            case 2:
                item = formatDuration(item);
                break;
        }
        return item;
    }, [[0, 0]], 3);

    // Create statistics table
    createTable($("#statisticsTable"), {"supportsControllersDiscrimination": true, "overall": {"data": ["Total", 401, 0, 0.0, 99.94014962593506, 67, 303, 83.0, 158.0, 172.0, 234.9000000000001, 1.3692315572021239, 2.534824332456934, 1.3979317208867565], "isController": false}, "titles": ["Label", "#Samples", "FAIL", "Error %", "Average", "Min", "Max", "Median", "90th pct", "95th pct", "99th pct", "Transactions/s", "Received", "Sent"], "items": [{"data": ["SEARCH.1 GET /employees/search", 44, 0, 0.0, 92.84090909090914, 76, 184, 85.0, 139.5, 153.5, 184.0, 0.1592667935974749, 0.15336357215509688, 0.30094057335140767], "isController": false}, {"data": ["PAY.1 GET /payrolls/me", 43, 0, 0.0, 87.09302325581397, 69, 155, 80.0, 133.6, 146.2, 155.0, 0.15299115497648205, 0.08680455179817975, 0.09113730911684965], "isController": false}, {"data": ["PAY.2 GET /employees/me", 42, 0, 0.0, 86.38095238095237, 68, 153, 82.5, 128.60000000000014, 151.8, 153.0, 0.15397926412576438, 0.13097259673197342, 0.09187629920004106], "isController": false}, {"data": ["REPORT.3 GET /employees/stats", 14, 0, 0.0, 91.28571428571428, 76, 136, 85.0, 135.5, 136.0, 136.0, 0.05374445280469266, 0.0360570694109608, 0.10003606156810957], "isController": false}, {"data": ["LSUB.1 POST /leave-requests", 42, 0, 0.0, 90.76190476190474, 73, 161, 85.5, 125.5000000000001, 153.60000000000002, 161.0, 0.15382643250865272, 0.13418680869668723, 0.11210430324866774], "isController": false}, {"data": ["REPORT.1 GET /payrolls/month/{m}/year/{y}", 15, 0, 0.0, 84.46666666666665, 71, 134, 81.0, 111.20000000000002, 134.0, 134.0, 0.05361048764099558, 0.030417669257244564, 0.10037307314972337], "isController": false}, {"data": ["ATT.1 GET /attendances/me/today", 43, 0, 0.0, 81.62790697674417, 69, 137, 76.0, 92.4, 129.39999999999998, 137.0, 0.1520901788651243, 0.08480809778514256, 0.09193732491944527], "isController": false}, {"data": ["LOGIN.2 GET /employees/me", 24, 0, 0.0, 81.54166666666669, 67, 134, 78.0, 117.5, 133.5, 134.0, 0.08539284265657134, 0.07263395112682973, 0.05095217467105966], "isController": false}, {"data": ["LOGIN.1 POST /auth/login", 24, 0, 0.0, 169.33333333333331, 148, 230, 158.5, 217.0, 228.25, 230.0, 0.08585533376261001, 0.15536126314659798, 0.022469950633183085], "isController": false}, {"data": ["LAPP.2 PUT /leave-requests/{id}/approve", 22, 0, 0.0, 90.36363636363636, 79, 142, 86.5, 126.89999999999996, 141.85, 142.0, 0.08351491500459332, 0.09268643043966807, 0.16384908617600388], "isController": false}, {"data": ["REPORT.2 GET /attendances/stats", 15, 0, 0.0, 83.53333333333333, 72, 152, 80.0, 113.00000000000003, 152.0, 152.0, 0.054264659597790345, 0.03624709684071152, 0.10111032276619529], "isController": false}, {"data": ["LAPP.1 GET /leave-requests/pending", 23, 0, 0.0, 169.47826086956522, 157, 218, 168.0, 203.80000000000004, 217.8, 218.0, 0.08263868927852831, 1.492970097369934, 0.15563175369179363], "isController": false}, {"data": ["ATT.2 GET /attendances/me/history", 42, 0, 0.0, 86.0, 70, 150, 78.0, 133.10000000000002, 139.4, 150.0, 0.15418388998612342, 0.09711778226665004, 0.10178545862365182], "isController": false}, {"data": ["SETUP.1 POST /auth/login (1 lan/VU)", 8, 0, 0.0, 247.375, 209, 303, 230.0, 303.0, 303.0, 303.0, 0.451849759954815, 1.1914007342558601, 0.11809208203897205], "isController": false}]}, function(index, item){
        switch(index){
            // Errors pct
            case 3:
                item = item.toFixed(2) + '%';
                break;
            // Mean
            case 4:
            // Mean
            case 7:
            // Median
            case 8:
            // Percentile 1
            case 9:
            // Percentile 2
            case 10:
            // Percentile 3
            case 11:
            // Throughput
            case 12:
            // Kbytes/s
            case 13:
            // Sent Kbytes/s
                item = item.toFixed(2);
                break;
        }
        return item;
    }, [[0, 0]], 0, summaryTableHeader);

    // Create error table
    createTable($("#errorsTable"), {"supportsControllersDiscrimination": false, "titles": ["Type of error", "Number of errors", "% in errors", "% in all samples"], "items": []}, function(index, item){
        switch(index){
            case 2:
            case 3:
                item = item.toFixed(2) + '%';
                break;
        }
        return item;
    }, [[1, 1]]);

        // Create top5 errors by sampler
    createTable($("#top5ErrorsBySamplerTable"), {"supportsControllersDiscrimination": false, "overall": {"data": ["Total", 401, 0, "", "", "", "", "", "", "", "", "", ""], "isController": false}, "titles": ["Sample", "#Samples", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors"], "items": [{"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}]}, function(index, item){
        return item;
    }, [[0, 0]], 0);

});
